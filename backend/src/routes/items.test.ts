import { test } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { itemsRoute } from "./items.js";
import type { Item } from "@second-brain/shared";

const fakeItem: Item = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: null as unknown as string, // nullable in the DB until auth exists (Decision #6)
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

// Minimal server: just the items plugin, not the full app (so these tests
// stay focused on items.ts's own behavior, and don't need index.ts's error
// handler for anything except what Fastify sets up by default).
function buildTestApp(deps: Parameters<typeof itemsRoute>[1] = {}) {
  const app = Fastify();
  app.register(itemsRoute, deps);
  return app;
}

test("POST /items: missing text returns 400", async () => {
  const app = buildTestApp();
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "text" },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: source_type other than 'text' returns 400 (Phase 0 restriction)", async () => {
  const app = buildTestApp();
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "url", text: "hello" },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: happy path returns 201 with the created item", async () => {
  const app = buildTestApp({
    createItem: async (input) => {
      assert.equal(input.text, "hello world");
      return { ok: true, item: fakeItem };
    },
  });

  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "text", text: "hello world" },
  });

  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.json(), fakeItem);
  await app.close();
});

test("POST /items: service failure returns 500 with consistent error shape", async () => {
  const app = buildTestApp({
    createItem: async () => ({ ok: false, error: "connection refused" }),
  });

  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "text", text: "hello world" },
  });

  assert.equal(response.statusCode, 500);
  assert.equal(response.json().error.code, "DB_ERROR");
  await app.close();
});

test("GET /items: happy path returns 200 with the item list", async () => {
  const app = buildTestApp({
    listItems: async () => ({ ok: true, items: [fakeItem] }),
  });

  const response = await app.inject({ method: "GET", url: "/items" });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), [fakeItem]);
  await app.close();
});

test("GET /items: service failure returns 500 with consistent error shape", async () => {
  const app = buildTestApp({
    listItems: async () => ({ ok: false, error: "connection refused" }),
  });

  const response = await app.inject({ method: "GET", url: "/items" });

  assert.equal(response.statusCode, 500);
  assert.equal(response.json().error.code, "DB_ERROR");
  await app.close();
});
