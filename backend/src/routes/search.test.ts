import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { buildServer } from "../index.js";
import { searchRoute } from "./search.js";

test("search requires authentication", async (t) => {
  const app = buildServer();
  t.after(() => app.close());
  assert.equal((await app.inject("/search?q=notes")).statusCode, 401);
});

test("search validates the query and uses the authenticated owner", async (t) => {
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } } });
  t.after(() => app.close());
  let enabled = false;
  let calls = 0;
  await app.register(async (scope) => searchRoute(scope, {
    enabled: () => enabled,
    authenticate: async request => { request.user = { id: "owner", email: null }; },
    search: async (id, query, limit) => {
      assert.deepEqual([id, query, limit], ["owner", "campus books", 2]);
      calls++;
      return [];
    },
  }));
  assert.equal((await app.inject("/search?q=notes")).statusCode, 503);
  enabled = true;
  for (const url of ["/search", "/search?q=%20", "/search?q=x&limit=30", "/search?q=x&user_id=other"]) {
    assert.equal((await app.inject(url)).statusCode, 400);
  }
  const result = await app.inject("/search?q=%20campus%20books%20&limit=2");
  assert.equal(result.statusCode, 200);
  assert.equal(result.headers["cache-control"], "no-store");
  assert.deepEqual(result.json(), { items: [] });
  assert.equal(calls, 1);
});
