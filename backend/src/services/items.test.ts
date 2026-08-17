import { test } from "node:test";
import assert from "node:assert/strict";
import { createItem, listItems } from "./items.js";
import type { ItemsRepository } from "../db/items.js";
import type { ItemProcessingQueue } from "../queue/item-processing.js";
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

// Fake queue that always succeeds — used by every test below that isn't
// specifically exercising enqueue failure, so those tests aren't
// incidentally depending on the *real* queue's behavior when REDIS_URL is
// unset (it would still resolve, via its own try/catch — see
// queue/item-processing.ts — but asserting against a fake makes the
// intent explicit rather than relying on that fallback).
const fakeQueue: ItemProcessingQueue = {
  enqueueProcessItem: async () => ({ ok: true }),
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
    fakeRepo,
    fakeQueue
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.item, fakeItem);
    assert.equal(result.enqueueError, undefined);
  }
});

test("createItem: article capture builds a row with source_url set and extracted_text/title null", async () => {
  const fakeArticleItem: Item = {
    ...fakeItem,
    id: "00000000-0000-0000-0000-000000000003",
    source_type: "article",
    source_url: "https://example.com/blog/second-brains",
    extracted_text: null,
  };
  const fakeRepo: ItemsRepository = {
    insertItem: async (row) => {
      assert.equal(row.source_type, "article");
      assert.equal(row.title, null);
      assert.equal(row.extracted_text, null);
      if (row.source_type === "article") {
        assert.equal(row.source_url, "https://example.com/blog/second-brains");
      }
      assert.equal(row.user_id, fakeUserId);
      return { data: fakeArticleItem, error: null };
    },
    listItems: async () => ({ data: [], error: null }),
  };

  const result = await createItem(
    {
      source_type: "article",
      source_url: "https://example.com/blog/second-brains",
    },
    fakeUserId,
    fakeRepo,
    fakeQueue
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.item, fakeArticleItem);
  }
});

test("createItem: article capture enqueues a process-item job, same as text (extraction happens in the worker)", async () => {
  const fakeArticleItem: Item = {
    ...fakeItem,
    id: "00000000-0000-0000-0000-000000000003",
    source_type: "article",
    source_url: "https://example.com/blog/second-brains",
    extracted_text: null,
  };
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: fakeArticleItem, error: null }),
    listItems: async () => ({ data: [], error: null }),
  };
  const enqueueCalls: unknown[] = [];
  const trackingQueue: ItemProcessingQueue = {
    enqueueProcessItem: async (data) => {
      enqueueCalls.push(data);
      return { ok: true };
    },
  };

  await createItem(
    {
      source_type: "article",
      source_url: "https://example.com/blog/second-brains",
    },
    fakeUserId,
    fakeRepo,
    trackingQueue
  );

  assert.deepEqual(enqueueCalls, [
    { itemId: fakeArticleItem.id, userId: fakeUserId },
  ]);
});

test("createItem: failure path surfaces the repository error", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: null, error: "connection refused" }),
    listItems: async () => ({ data: [], error: null }),
  };

  const result = await createItem(
    { source_type: "text", text: "hello world" },
    fakeUserId,
    fakeRepo,
    fakeQueue
  );

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "connection refused");
  }
});

test("createItem: enqueues a process-item job with the new item's id and the caller's user id", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: fakeItem, error: null }),
    listItems: async () => ({ data: [], error: null }),
  };
  const enqueueCalls: unknown[] = [];
  const trackingQueue: ItemProcessingQueue = {
    enqueueProcessItem: async (data) => {
      enqueueCalls.push(data);
      return { ok: true };
    },
  };

  await createItem(
    { source_type: "text", text: "hello world" },
    fakeUserId,
    fakeRepo,
    trackingQueue
  );

  assert.deepEqual(enqueueCalls, [{ itemId: fakeItem.id, userId: fakeUserId }]);
});

test("createItem: enqueue failure still returns the created item (never lose the capture — PRD Section 9)", async () => {
  const fakeRepo: ItemsRepository = {
    insertItem: async () => ({ data: fakeItem, error: null }),
    listItems: async () => ({ data: [], error: null }),
  };
  const failingQueue: ItemProcessingQueue = {
    enqueueProcessItem: async () => ({ ok: false, error: "redis unreachable" }),
  };

  const result = await createItem(
    { source_type: "text", text: "hello world" },
    fakeUserId,
    fakeRepo,
    failingQueue
  );

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.item, fakeItem);
    assert.equal(result.enqueueError, "redis unreachable");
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
