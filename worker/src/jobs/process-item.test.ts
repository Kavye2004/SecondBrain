import { test } from "node:test";
import assert from "node:assert/strict";
import { processItemJob, type Stage } from "./process-item.js";
import type { ItemsRepository } from "../db/items.js";
import type { Item, ItemStatus } from "@second-brain/shared";

const fakeItem: Item = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: "00000000-0000-0000-0000-0000000000aa",
  source_type: "text",
  source_url: null,
  raw_file_ref: null,
  title: null,
  extracted_text: "hello world",
  summary: null,
  tags: [],
  project_id: null,
  created_at: "2026-08-08T00:00:00.000Z",
  status: "processing",
};

// Not exercised by any test below (every test here either passes an
// explicit `stages` array or a repo whose updateItemStatus fails before a
// stage would matter) — present only so fakeRepo objects satisfy the full
// ItemsRepository shape. A real stage's own use of getItem/updateItemContent
// is tested in jobs/stages/generate-summary-and-tags.test.ts, not here —
// this file tests processItemJob's orchestration (the loop, ordering,
// failure handling), independent of what any real stage actually does.
// See process-item.ts's comment on the `stages` parameter for why that
// split exists.
const unusedRepoMethods = {
  getItem: async (): Promise<{ data: Item | null; error: string | null }> => {
    throw new Error("getItem should not be called in these tests");
  },
  updateItemContent: async (): Promise<{
    data: Item | null;
    error: string | null;
  }> => {
    throw new Error("updateItemContent should not be called in these tests");
  },
};

test("processItemJob: happy path (no pipeline stages) marks the item ready", async () => {
  const calls: Array<{ itemId: string; status: ItemStatus }> = [];
  const fakeRepo: ItemsRepository = {
    ...unusedRepoMethods,
    updateItemStatus: async (itemId, status) => {
      calls.push({ itemId, status });
      return { data: { ...fakeItem, status }, error: null };
    },
  };

  const result = await processItemJob(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    fakeRepo,
    []
  );

  assert.equal(result.ok, true);
  assert.deepEqual(calls, [{ itemId: fakeItem.id, status: "ready" }]);
});

test("processItemJob: runs provided stages, in order, before marking the item ready", async () => {
  const calls: string[] = [];
  const stageA: Stage = async () => {
    calls.push("stageA");
  };
  const stageB: Stage = async () => {
    calls.push("stageB");
  };
  const fakeRepo: ItemsRepository = {
    ...unusedRepoMethods,
    updateItemStatus: async (itemId, status) => {
      calls.push(`status:${status}`);
      return { data: { ...fakeItem, status }, error: null };
    },
  };

  const result = await processItemJob(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    fakeRepo,
    [stageA, stageB]
  );

  assert.equal(result.ok, true);
  assert.deepEqual(calls, ["stageA", "stageB", "status:ready"]);
});

test("processItemJob: a stage throwing marks the item failed instead of ready", async () => {
  const calls: Array<{ itemId: string; status: ItemStatus }> = [];
  const failingStage: Stage = async () => {
    throw new Error("stage exploded");
  };
  const fakeRepo: ItemsRepository = {
    ...unusedRepoMethods,
    updateItemStatus: async (itemId, status) => {
      calls.push({ itemId, status });
      return { data: { ...fakeItem, status }, error: null };
    },
  };

  const result = await processItemJob(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    fakeRepo,
    [failingStage]
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "stage exploded");
  }
  assert.deepEqual(calls, [{ itemId: fakeItem.id, status: "failed" }]);
});

test("processItemJob: failure marking the item ready falls back to marking it failed", async () => {
  const calls: Array<{ itemId: string; status: ItemStatus }> = [];
  const fakeRepo: ItemsRepository = {
    ...unusedRepoMethods,
    updateItemStatus: async (itemId, status) => {
      calls.push({ itemId, status });
      if (status === "ready") {
        return { data: null, error: "connection refused" };
      }
      return { data: { ...fakeItem, status }, error: null };
    },
  };

  const result = await processItemJob(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    fakeRepo,
    []
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "connection refused");
  }
  // Both writes happened, in order: the attempt that failed, then the
  // fallback that recorded the failure.
  assert.deepEqual(calls, [
    { itemId: fakeItem.id, status: "ready" },
    { itemId: fakeItem.id, status: "failed" },
  ]);
});

test("processItemJob: fallback failed-status write itself throwing doesn't mask the original error", async () => {
  const fakeRepo: ItemsRepository = {
    ...unusedRepoMethods,
    updateItemStatus: async (_itemId, status) => {
      if (status === "ready") {
        return { data: null, error: "connection refused" };
      }
      // The fallback write itself rejects outright (not just an error
      // field) — a network-level failure, say. processItemJob must still
      // resolve with the *original* "connection refused" error, not
      // reject with this one.
      throw new Error("redis unreachable");
    },
  };

  const result = await processItemJob(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    fakeRepo,
    []
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "connection refused");
  }
});
