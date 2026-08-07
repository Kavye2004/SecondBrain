import { test } from "node:test";
import assert from "node:assert/strict";
import { createItem, listItems } from "./items.js";
import type { ItemsRepository } from "../db/items.js";
import type { Item } from "@second-brain/shared";

const fakeUserId = "00000000-0000-0000-0000-0000000000aa";

const fakeItem: Item = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: fakeUserId,
  source_type: "text",
  source_url: null,
  raw_file_ref: null,
  title: null,
  extracted_text: "hello world",
  summary: null,
  tags: [],
  project_id: null,
  created_at: "2026-07-20T00:00:00.000Z",
  status: "processing",
};

test("createItem: happy path returns the inserted item, scoped to the caller's user id", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async (row) => {
      assert.equal(row.source_type, "text");
      assert.equal(row.extracted_text, "hello world");
      assert.equal(row.user_id, fakeUserId);
      return { data: fakeItem, error: null };
    },
    listItems: async () => ({ data: [], error: null }),
  };

  const result = await createItem(
    { source_type: "text", text: "hello world" },
    fakeUserId,
    fakeRepo
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.item, fakeItem);
  }
});

test("createItem: failure path surfaces the repository error", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: null, error: "connection refused" }),
    listItems: async () => ({ data: [], error: null }),
  };

  const result = await createItem(
    { source_type: "text", text: "hello world" },
    fakeUserId,
    fakeRepo
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "connection refused");
  }
});

test("listItems: happy path returns the repository's items for the given user id", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: null, error: null }),
    listItems: async (userId) => {
      assert.equal(userId, fakeUserId);
      return { data: [fakeItem], error: null };
    },
  };

  const result = await listItems(fakeUserId, fakeRepo);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.items.length, 1);
    assert.deepEqual(result.items[0], fakeItem);
  }
});

test("listItems: failure path surfaces the repository error", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: null, error: null }),
    listItems: async () => ({ data: null, error: "connection refused" }),
  };

  const result = await listItems(fakeUserId, fakeRepo);

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "connection refused");
  }
});
