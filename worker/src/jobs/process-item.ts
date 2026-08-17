import type { ProcessItemJobData } from "@second-brain/shared";
import { itemsRepository, type ItemsRepository } from "../db/items.js";
import type { Stage } from "./types.js";
import { extractArticleText } from "./stages/extract-article-text.js";
import { generateSummaryAndTags } from "./stages/generate-summary-and-tags.js";

export type { Stage };
export type ProcessItemResult = { ok: true } | { ok: false; error: string };

// The full future pipeline (PRD Sections 8.2 and 10; ARCHITECTURE.md
// Section 6): extract -> tag/summarize -> embed. `generateSummaryAndTags`
// (added August 12, 2026 — see adr/0010-llm-provider-for-tagging-and-summarization.md)
// was the first real entry; `extractArticleText` (added August 15, 2026 —
// see adr/0011-readability-extraction-for-article-capture.md) is the
// second, and runs *first* in the array — it fills in `extracted_text`
// for article/URL captures, which generateSummaryAndTags already knows
// how to wait for (it no-ops on empty `extracted_text`, unchanged since
// the step that built it). Exactly as this comment originally promised
// when the array was empty: adding each stage meant writing an ordinary
// async function and pushing it here — nothing about the orchestration
// logic below (the loop, the try/catch, the status-transition calls)
// changed to make room for either one. OCR, transcription, and embedding
// remain future entries, per ARCHITECTURE.md Section 6.
//
// Exported (not just a local const) so process-item.test.ts can assert
// this array is actually wired up correctly — right order, right
// functions — as a cheap, network-free regression check, without
// exercising what any real stage's own real dependencies would do (see
// the `stages` parameter's own comment, below, for why that's a separate
// concern from this array's *contents*).
export const PIPELINE_STAGES: Stage[] = [
  extractArticleText,
  generateSummaryAndTags,
];

// One job = one item's full pipeline, start to finish (see the ADR for
// why this is a single job type rather than one BullMQ job per stage).
// A job that reaches here always ends with the item's `status` at
// "ready" or "failed" — never stuck at "processing" because this
// function threw before updating anything.
//
// `stages` is a new parameter, added in the same step as the first real
// stage above, for exactly the reason `repo` was already a parameter:
// CODING_STANDARDS.md's Testing Standards requires pipeline steps to be
// testable "with mocked AI calls" and without live infrastructure. Before
// this, PIPELINE_STAGES being empty meant that requirement was trivially
// true — there was no real work inside the loop for a test to need to
// fake. Now that a real stage exists (and calls a real LLM API and a real
// database by default), process-item.test.ts needs a way to exercise this
// function's orchestration — the loop, ordering, and failure handling —
// without also exercising whatever a real stage's own real dependencies
// would do. Defaulting to PIPELINE_STAGES keeps production behavior
// identical to calling this with no third argument at all; tests pass
// their own fake stages instead. The real stage's own logic is unit-tested
// separately and directly, with its own fakes — see
// jobs/stages/generate-summary-and-tags.test.ts.
export async function processItemJob(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository,
  stages: Stage[] = PIPELINE_STAGES
): Promise<ProcessItemResult> {
  try {
    for (const stage of stages) {
      await stage(data);
    }

    const { error } = await repo.updateItemStatus(data.itemId, "ready");
    if (error) {
      throw new Error(error);
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);

    // Best-effort, genuinely: wrapped in its own try/catch so that even if
    // *this* write throws, the original error below is still what gets
    // returned — a failure while recording a failure must never mask the
    // failure that caused it. If both writes fail, the item is left at
    // "processing" indefinitely. That gap is real and currently
    // unmitigated — no reconciliation sweep exists yet to find items stuck
    // this way (see DATABASE_SCHEMA.md's Known Limitations and the ADR's
    // Consequences). Not silently swallowed either way — the original
    // error is still what gets returned and, via the BullMQ worker,
    // logged and recorded as the job's own failure reason.
    try {
      await repo.updateItemStatus(data.itemId, "failed");
    } catch {
      // Nothing more to do here — see comment above.
    }

    return { ok: false, error: message };
  }
}
