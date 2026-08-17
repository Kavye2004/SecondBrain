import { test } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { itemsRoute } from "./items.js";
import type { AuthPreHandler } from "../plugins/auth.js";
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

// Stands in for a real Authorization header check: sets request.user the
// way the real preHandler would after a token verifies successfully. Used
// by every test below that needs to reach the route handler — the two
// "unauthenticated" tests deliberately do NOT use this, to exercise the
// real default preHandler instead (see those tests for why that's safe
// without a live Supabase project).
const fakeAuthenticate: AuthPreHandler = async (request) => {
  request.user = { id: fakeUserId, email: "dev@example.com" };
};

// Minimal server: just the items plugin, not the full app (so these tests
// stay focused on items.ts's own behavior, and don't need index.ts's error
// handler for anything except what Fastify sets up by default).
// `ajv.customOptions.removeAdditional: false` matches index.ts's own
// `buildServer()` — Fastify's default (`removeAdditional: true`) silently
// strips fields `additionalProperties: false` was supposed to reject
// instead of rejecting the request; see index.ts's comment for the full
// story of how this step's own tests caught that. Without this override
// here too, these tests would validate against a differently-configured
// ajv instance than the one that actually runs in production.
function buildTestApp(deps: Parameters<typeof itemsRoute>[1] = {}) {
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } } });
  app.register(itemsRoute, deps);
  return app;
}

test("POST /items: missing text returns 400", async () => {
  const app = buildTestApp({ authenticate: fakeAuthenticate });
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "text" },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: source_type other than 'text' or 'article' returns 400 (unsupported source type)", async () => {
  const app = buildTestApp({ authenticate: fakeAuthenticate });
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "pdf", text: "hello" },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: article capture missing source_url returns 400", async () => {
  const app = buildTestApp({ authenticate: fakeAuthenticate });
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "article" },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: mixing 'text' source_type with a source_url field returns 400 (matches neither shape)", async () => {
  const app = buildTestApp({ authenticate: fakeAuthenticate });
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: {
      source_type: "text",
      text: "hello",
      source_url: "https://example.com",
    },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: mixing 'article' source_type with a text field returns 400 (matches neither shape)", async () => {
  const app = buildTestApp({ authenticate: fakeAuthenticate });
  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: {
      source_type: "article",
      source_url: "https://example.com",
      text: "hello",
    },
  });

  assert.equal(response.statusCode, 400);
  await app.close();
});

test("POST /items: article capture happy path returns 201 with the created item", async () => {
  const fakeArticleItem: Item = {
    ...fakeItem,
    id: "00000000-0000-0000-0000-000000000003",
    source_type: "article",
    source_url: "https://example.com/blog/second-brains",
    extracted_text: null,
  };
  const app = buildTestApp({
    authenticate: fakeAuthenticate,
    createItem: async (input, userId) => {
      assert.equal(input.source_type, "article");
      assert.equal(input.source_url, "https://example.com/blog/second-brains");
      assert.equal(userId, fakeUserId);
      return { ok: true, item: fakeArticleItem };
    },
  });

  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: {
      source_type: "article",
      source_url: "https://example.com/blog/second-brains",
    },
  });

  assert.equal(response.statusCode, 201);
  assert.deepEqual(response.json(), fakeArticleItem);
  await app.close();
});

test("POST /items: missing Authorization header returns 401, service never called", async () => {
  // No `authenticate` override -> the real default preHandler runs. That's
  // safe here without a live Supabase project because a missing bearer
  // token is rejected before the repository is ever called (see
  // services/auth.ts and services/auth.test.ts for the same guarantee at
  // the layer below this one).
  const app = buildTestApp({
    createItem: async () => {
      throw new Error("should not be called when unauthenticated");
    },
  });

  const response = await app.inject({
    method: "POST",
    url: "/items",
    payload: { source_type: "text", text: "hello world" },
  });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().error.code, "UNAUTHORIZED");
  await app.close();
});

test("POST /items: happy path returns 201 with the created item", async () => {
  const app = buildTestApp({
    authenticate: fakeAuthenticate,
    createItem: async (input, userId) => {
      assert.equal(input.text, "hello world");
      assert.equal(userId, fakeUserId);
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

test("POST /items: enqueue failure still returns 201 with the created item (logged, not client-facing)", async () => {
  const app = buildTestApp({
    authenticate: fakeAuthenticate,
    createItem: async () => ({
      ok: true,
      item: fakeItem,
      enqueueError: "redis unreachable",
    }),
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
    authenticate: fakeAuthenticate,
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

test("GET /items: missing Authorization header returns 401, service never called", async () => {
  const app = buildTestApp({
    listItems: async () => {
      throw new Error("should not be called when unauthenticated");
    },
  });

  const response = await app.inject({ method: "GET", url: "/items" });

  assert.equal(response.statusCode, 401);
  assert.equal(response.json().error.code, "UNAUTHORIZED");
  await app.close();
});

test("GET /items: happy path returns 200 with the item list", async () => {
  const app = buildTestApp({
    authenticate: fakeAuthenticate,
    listItems: async (userId) => {
      assert.equal(userId, fakeUserId);
      return { ok: true, items: [fakeItem] };
    },
  });

  const response = await app.inject({ method: "GET", url: "/items" });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), [fakeItem]);
  await app.close();
});

test("GET /items: service failure returns 500 with consistent error shape", async () => {
  const app = buildTestApp({
    authenticate: fakeAuthenticate,
    listItems: async () => ({ ok: false, error: "connection refused" }),
  });

  const response = await app.inject({ method: "GET", url: "/items" });

  assert.equal(response.statusCode, 500);
  assert.equal(response.json().error.code, "DB_ERROR");
  await app.close();
});
