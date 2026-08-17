// The AI enrichment stage's model client. Mirrors db/items.ts's shape
// (CODING_STANDARDS.md Testability / Dependency Injection): a narrow
// interface plus a real implementation, so jobs/stages/generate-summary-and-tags.ts
// can be unit-tested against a fake without a live API key —
// CODING_STANDARDS.md's Testing Standards requires exactly this for
// "processing pipeline steps (extraction, tagging, embedding)."
//
// Provider choice (Anthropic Claude, called directly over HTTP rather than
// via the @anthropic-ai/sdk package) is recorded in
// adr/0010-llm-provider-for-tagging-and-summarization.md — see that file
// for the alternatives considered and why. Decision #3 (DECISIONS.md) had
// already settled on a hosted LLM API in general ("Claude/GPT for
// chat+tagging") without picking one; this file is where that gets made
// concrete for the first time.

export interface SummaryAndTags {
  summary: string;
  tags: string[];
}

export interface LLMClient {
  // Added so a caller (generateSummaryAndTags) can check availability
  // *before* attempting a call, rather than only finding out via a thrown
  // error — see that stage's own comment for why this distinction matters
  // now that LLM enrichment is optional rather than required (the
  // developer running this without a funded Anthropic API key yet;
  // AI_MEMORY/DECISIONS.md's log entry for this change). Deliberately a
  // separate method, not a parameter on `generateSummaryAndTags` itself —
  // "is this configured" is a property of the client, the same way a
  // database client's connection state would be, not something the caller
  // should have to already know and pass in.
  isConfigured(): boolean;
  generateSummaryAndTags(text: string): Promise<SummaryAndTags>;
}

// FR-11(b) (PRD Section 8.2) asks for "3-6 auto-generated tags." Six is
// enforced here as a hard cap on whatever the model returns; three is
// stated in the prompt as guidance, not enforced as a floor — rejecting an
// otherwise-good summary purely for returning two tags would be a stricter
// failure mode than this step needs, and the model reliably returns more
// than that in practice.
const MAX_TAGS = 6;

// Cost control (PRD Section 17's "AI API costs could add up" risk, and
// Section 9's non-functional cost-awareness note) — bounds what a single
// item can cost to process regardless of how long the captured text is.
// ~12,000 characters is roughly 3,000 tokens for typical English prose,
// comfortably more than a summary/tagging pass needs to do its job well.
// A deliberately simple, un-tuned constant, the same spirit as the queue's
// `attempts: 3` default (backend/src/queue/item-processing.ts) — a
// reasonable guess, not a measurement, revisit once real usage exists.
const MAX_INPUT_CHARS = 12_000;

const DEFAULT_MODEL = "claude-haiku-4-5-20251001";
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";

const SYSTEM_PROMPT =
  "You are a summarization and tagging assistant embedded in a personal " +
  "knowledge management tool. Given the text of a single saved item, " +
  "respond with ONLY a single JSON object and nothing else — no prose, " +
  'no markdown code fences. The object must have exactly this shape: ' +
  '{"summary": string, "tags": string[]}. `summary` must be 2-3 sentences ' +
  "capturing the main point of the text, written for someone deciding " +
  "whether to come back and read the whole thing later. `tags` must be " +
  "3-6 short, lowercase, topic-based tags (single words or short " +
  "phrases, no leading '#', no punctuation).";

// Exported for jobs/stages/generate-summary-and-tags.test.ts and
// llm/client.test.ts — this is the part of the file with real branching
// logic (JSON extraction, shape validation, tag normalization), and it
// doesn't touch the network, so it's tested directly and thoroughly rather
// than only indirectly through a mocked fetch.
export function parseSummaryAndTagsResponse(rawText: string): SummaryAndTags {
  // The system prompt asks for raw JSON with no code fences, but models
  // don't always follow formatting instructions exactly — stripping a
  // ```json ... ``` wrapper if one shows up anyway is cheap defensive
  // parsing, not a design this code relies on.
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripped);
  } catch {
    throw new Error(
      `LLM response was not valid JSON: ${stripped.slice(0, 200)}`
    );
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("LLM response JSON was not an object.");
  }

  const { summary, tags } = parsed as Record<string, unknown>;

  if (typeof summary !== "string" || summary.trim().length === 0) {
    throw new Error("LLM response was missing a non-empty `summary` string.");
  }

  if (!Array.isArray(tags)) {
    throw new Error("LLM response's `tags` field was not an array.");
  }

  // Normalize rather than reject: trim whitespace, drop anything that
  // isn't a non-empty string once trimmed, de-duplicate, cap at MAX_TAGS.
  // A model returning "close enough" tags (extra whitespace, one
  // duplicate) is far more likely than one returning a genuinely broken
  // shape — that case is already handled by the `Array.isArray` check
  // above, which does throw.
  const normalizedTags = Array.from(
    new Set(
      tags
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
    )
  ).slice(0, MAX_TAGS);

  return { summary: summary.trim(), tags: normalizedTags };
}

export const llmClient: LLMClient = {
  // Same truthiness check `generateSummaryAndTags` below already used
  // before throwing — factored out here so a caller can ask the question
  // instead of triggering (and having to catch) the throw. Whitespace-only
  // values aren't specially handled, matching the check this replaces
  // exactly — not a behavior change, just exposing it as its own method.
  isConfigured() {
    return Boolean(process.env.LLM_API_KEY);
  },

  async generateSummaryAndTags(text) {
    // Checked here, at call time, not at module load — the same reasoning
    // db/supabase.ts documents for its own env check: merely importing
    // this module (which happens every time process-item.ts or its tests
    // load) must never require LLM_API_KEY to be set.
    const LLM_API_KEY = process.env.LLM_API_KEY;
    if (!LLM_API_KEY) {
      throw new Error(
        "Missing LLM_API_KEY. Copy .env.example to .env at the repo root " +
          "and fill in an Anthropic API key (console.anthropic.com -> API Keys)."
      );
    }

    const model = process.env.LLM_MODEL || DEFAULT_MODEL;
    const truncatedText = text.slice(0, MAX_INPUT_CHARS);

    const response = await fetch(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": LLM_API_KEY,
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model,
        max_tokens: 512,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: truncatedText }],
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      throw new Error(
        `Anthropic API request failed (${response.status} ${response.statusText}): ${errorBody.slice(0, 300)}`
      );
    }

    const body = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    const textBlock = body.content?.find((block) => block.type === "text");
    if (!textBlock?.text) {
      throw new Error("Anthropic API response contained no text content.");
    }

    return parseSummaryAndTagsResponse(textBlock.text);
  },
};
