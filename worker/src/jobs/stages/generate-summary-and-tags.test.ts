import { test } from "node:test";
import assert from "node:assert/strict";
import { generateSummaryAndTags } from "./generate-summary-and-tags.js";
import type { ItemsRepository, ItemContentUpdate } from "../../db/items.js";
import type { LLMClient } from "../../llm/client.js";
import type { Item } from "@second-brain/shared";

const fakeItem: Item = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: "00000000-0000-0000-0000-0000000000aa",
  source_type: "text",
  source_url: null,
  raw_file_ref: null,
  title: null,
  extracted_text: "A long article about second brains and note-taking.",
  summary: null,
  tags: [],
  project_id: null,
  created_at: "2026-08-08T00:00:00.000Z",
  status: "processing",
};

function makeRepo(overrides: Partial<ItemsRepository> = {}): ItemsRepository {
  return {
    updateItemStatus: async () => {
      throw new Error("updateItemStatus should not be called by this stage");
    },
    getItem: async () => ({ data: fakeItem, error: null }),
    updateItemContent: async () => ({ data: fakeItem, error: null }),
    updateItemExtraction: async () => {
      throw new Error(
        "updateItemExtraction should not be called by this stage"
      );
    },
    ...overrides,
  };
}

function makeLLM(overrides: Partial<LLMClient> = {}): LLMClient {
  return {
    isConfigured: () => true,
    generateSummaryAndTags: async () => ({
      summary: "A summary.",
      tags: ["notes", "productivity"],
    }),
    ...overrides,
  };
}

test("generateSummaryAndTags: skips cleanly when the LLM client isn't configured (no LLM_API_KEY) — no item fetch, no LLM call, no write, no throw", async () => {
  let getItemCalled = false;
  let llmCalled = false;
  let writeCalled = false;

  const repo = makeRepo({
    getItem: async () => {
      getItemCalled = true;
      return { data: fakeItem, error: null };
    },
    updateItemContent: async () => {
      writeCalled = true;
      return { data: fakeItem, error: null };
    },
  });
  const llm = makeLLM({
    isConfigured: () => false,
    generateSummaryAndTags: async () => {
      llmCalled = true;
      return { summary: "x", tags: [] };
    },
  });

  // The whole point: this must resolve, not reject — an unconfigured LLM
  // is not this item's problem, and must never fail the job. process-item.ts's
  // loop moving on to `updateItemStatus(..., "ready")` after this resolves
  // is what actually gets the item to "ready"; this test only needs to
  // confirm the stage itself doesn't throw and doesn't touch anything.
  await generateSummaryAndTags(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    repo,
    llm
  );

  assert.equal(getItemCalled, false);
  assert.equal(llmCalled, false);
  assert.equal(writeCalled, false);
});

test("generateSummaryAndTags: happy path writes the LLM's summary and tags", async () => {
  const contentWrites: Array<{ itemId: string; content: ItemContentUpdate }> =
    [];
  const llmCalls: string[] = [];

  const repo = makeRepo({
    updateItemContent: async (itemId, content) => {
      contentWrites.push({ itemId, content });
      return { data: { ...fakeItem, ...content }, error: null };
    },
  });
  const llm = makeLLM({
    generateSummaryAndTags: async (text) => {
      llmCalls.push(text);
      return { summary: "A summary.", tags: ["notes", "productivity"] };
    },
  });

  await generateSummaryAndTags(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    repo,
    llm
  );

  assert.deepEqual(llmCalls, [fakeItem.extracted_text]);
  assert.deepEqual(contentWrites, [
    {
      itemId: fakeItem.id,
      content: { summary: "A summary.", tags: ["notes", "productivity"] },
    },
  ]);
});

test("generateSummaryAndTags: throws when the item can't be found", async () => {
  const repo = makeRepo({
    getItem: async () => ({ data: null, error: null }),
  });

  await assert.rejects(
    () =>
      generateSummaryAndTags(
        { itemId: fakeItem.id, userId: fakeItem.user_id },
        repo,
        makeLLM()
      ),
    /not found/
  );
});

test("generateSummaryAndTags: throws and surfaces the repository error when the fetch itself fails", async () => {
  const repo = makeRepo({
    getItem: async () => ({ data: null, error: "connection refused" }),
  });

  await assert.rejects(
    () =>
      generateSummaryAndTags(
        { itemId: fakeItem.id, userId: fakeItem.user_id },
        repo,
        makeLLM()
      ),
    /connection refused/
  );
});

test("generateSummaryAndTags: no-ops when the item has no extracted text yet", async () => {
  let llmCalled = false;
  let writeCalled = false;

  const repo = makeRepo({
    getItem: async () => ({
      data: { ...fakeItem, extracted_text: null },
      error: null,
    }),
    updateItemContent: async () => {
      writeCalled = true;
      return { data: fakeItem, error: null };
    },
  });
  const llm = makeLLM({
    generateSummaryAndTags: async () => {
      llmCalled = true;
      return { summary: "x", tags: [] };
    },
  });

  await generateSummaryAndTags(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    repo,
    llm
  );

  assert.equal(llmCalled, false);
  assert.equal(writeCalled, false);
});

test("generateSummaryAndTags: no-ops when the item already has a summary (retry idempotency)", async () => {
  let llmCalled = false;

  const repo = makeRepo({
    getItem: async () => ({
      data: { ...fakeItem, summary: "Already summarized." },
      error: null,
    }),
  });
  const llm = makeLLM({
    generateSummaryAndTags: async () => {
      llmCalled = true;
      return { summary: "x", tags: [] };
    },
  });

  await generateSummaryAndTags(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    repo,
    llm
  );

  assert.equal(llmCalled, false);
});

test("generateSummaryAndTags: propagates an LLM call failure", async () => {
  const llm = makeLLM({
    generateSummaryAndTags: async () => {
      throw new Error("Anthropic API request failed (429 Too Many Requests)");
    },
  });

  await assert.rejects(
    () =>
      generateSummaryAndTags(
        { itemId: fakeItem.id, userId: fakeItem.user_id },
        makeRepo(),
        llm
      ),
    /429/
  );
});

test("generateSummaryAndTags: throws when writing the result back fails", async () => {
  const repo = makeRepo({
    updateItemContent: async () => ({ data: null, error: "row not found" }),
  });

  await assert.rejects(
    () =>
      generateSummaryAndTags(
        { itemId: fakeItem.id, userId: fakeItem.user_id },
        repo,
        makeLLM()
      ),
    /row not found/
  );
});

test("manual blank fields skip inference, but missing automatic tags can still be generated", async () => {
  const item = { ...fakeItem, summary: null, tags: [], summary_manual: true, tags_manual: true };
  const job = { itemId: item.id, userId: item.user_id };
  let count = 0;
  const repo = makeRepo({ getItem: async () => ({data:item,error:null}) });
  const llm = makeLLM({ generateSummaryAndTags:async () => { count++;return {summary:"Suggestion",tags:["test"]} } });
  await generateSummaryAndTags(job,repo,llm);
  assert.equal(count,0);
  item.tags_manual=false;
  await generateSummaryAndTags(job,repo,llm);
  assert.equal(count,1);
});
