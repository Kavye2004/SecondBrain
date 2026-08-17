import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSummaryAndTagsResponse, llmClient } from "./client.js";

// This file tests only parseSummaryAndTagsResponse — the part of
// llm/client.ts with real branching logic. The `llmClient.generateSummaryAndTags`
// export itself makes a real `fetch` call and is deliberately not unit
// tested here, the same "real infrastructure wiring, not business logic"
// split this codebase already draws for db/supabase.ts and
// worker/src/queue/item-processing.ts — see BOOK Volume 03 Section 3.8.
// `isConfigured` is the one other piece of this file with real logic
// (rather than network wiring) and no network involved, so it's tested
// directly below, the same reasoning as parseSummaryAndTagsResponse.

// Both tests below manipulate process.env.LLM_API_KEY directly — the one
// exception, in this whole test suite, to "tests never touch real
// credentials." Restoring the original value in a `finally` (not just
// deleting it) matters: `node --test` runs every file in this directory
// tree in the same process by default, and this suite's own credential-free
// design (CODING_STANDARDS.md Testing Standards) depends on no test
// leaking a stray env var into a later one.
test("llmClient.isConfigured: false when LLM_API_KEY is unset", () => {
  const original = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  try {
    assert.equal(llmClient.isConfigured(), false);
  } finally {
    if (original === undefined) {
      delete process.env.LLM_API_KEY;
    } else {
      process.env.LLM_API_KEY = original;
    }
  }
});

test("llmClient.isConfigured: true when LLM_API_KEY is set", () => {
  const original = process.env.LLM_API_KEY;
  process.env.LLM_API_KEY = "test-key-not-a-real-credential";
  try {
    assert.equal(llmClient.isConfigured(), true);
  } finally {
    if (original === undefined) {
      delete process.env.LLM_API_KEY;
    } else {
      process.env.LLM_API_KEY = original;
    }
  }
});

test("parseSummaryAndTagsResponse: parses well-formed JSON", () => {
  const result = parseSummaryAndTagsResponse(
    '{"summary": "A short summary.", "tags": ["notes", "productivity"]}'
  );

  assert.deepEqual(result, {
    summary: "A short summary.",
    tags: ["notes", "productivity"],
  });
});

test("parseSummaryAndTagsResponse: strips a ```json code fence if the model adds one anyway", () => {
  const raw = [
    "```json",
    '{"summary": "A short summary.", "tags": ["notes"]}',
    "```",
  ].join("\n");

  const result = parseSummaryAndTagsResponse(raw);

  assert.deepEqual(result, { summary: "A short summary.", tags: ["notes"] });
});

test("parseSummaryAndTagsResponse: trims, de-duplicates, and caps tags at 6", () => {
  const result = parseSummaryAndTagsResponse(
    JSON.stringify({
      summary: "A summary.",
      tags: [
        " notes ",
        "notes",
        "a",
        "b",
        "c",
        "d",
        "e",
        "f",
        "",
        "   ",
      ],
    })
  );

  assert.equal(result.tags.length, 6);
  assert.deepEqual(result.tags, ["notes", "a", "b", "c", "d", "e"]);
});

test("parseSummaryAndTagsResponse: throws on malformed JSON", () => {
  assert.throws(
    () => parseSummaryAndTagsResponse("not json at all"),
    /not valid JSON/
  );
});

test("parseSummaryAndTagsResponse: throws when `summary` is missing", () => {
  assert.throws(
    () => parseSummaryAndTagsResponse('{"tags": ["a"]}'),
    /summary/
  );
});

test("parseSummaryAndTagsResponse: throws when `summary` is an empty string", () => {
  assert.throws(
    () => parseSummaryAndTagsResponse('{"summary": "  ", "tags": ["a"]}'),
    /summary/
  );
});

test("parseSummaryAndTagsResponse: throws when `tags` is not an array", () => {
  assert.throws(
    () =>
      parseSummaryAndTagsResponse('{"summary": "ok", "tags": "not-an-array"}'),
    /tags/
  );
});

test("parseSummaryAndTagsResponse: throws when the JSON is an array, not an object", () => {
  assert.throws(
    () => parseSummaryAndTagsResponse("[1, 2, 3]"),
    /not an object/
  );
});
