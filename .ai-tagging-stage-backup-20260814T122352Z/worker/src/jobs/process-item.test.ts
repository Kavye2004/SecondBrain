import { test } from "node:test";
import assert from "node:assert/strict";
import { processItemJob } from "./process-item.js";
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

test("processItemJob: happy path (no pipeline stages) marks the item ready", async () => {
  const calls: Array<{ itemId: string; status: ItemStatus }> = [];
  const fakeRepo: ItemsRepository = {
    updateItemStatus: async (itemId, status) => {
      calls.push({ itemId, status });
      return { data: { ...fakeItem, status }, error: null };
    },
  };

  const result = await processItemJob(
    { itemId: fakeItem.id, userId: fakeItem.user_id },
    fakeRepo
  );

  assert.equal(result.ok, true);
  assert.deepEqual(calls, [{ itemId: fakeItem.id, status: "ready" }]);
});

test("processItemJob: failure marking the item ready falls back to marking it failed", async () => {
  const calls: Array<{ itemId: string; status: ItemStatus }> = [];
  const fakeRepo: ItemsRepository = {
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
    fakeRepo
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
    fakeRepo
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "connection refused");
  }
});
