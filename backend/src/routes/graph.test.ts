import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { buildServer } from "../index.js";
import { graphRoute } from "./graph.js";

test("map authenticates and uses only the verified owner", async t => {
  const url = "/chat/sessions/graph";
  const server = buildServer();
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } } });
  t.after(async () => { await server.close(); await app.close(); });
  assert.equal((await server.inject(url)).statusCode, 401);
  const calls: unknown[] = [];
  await graphRoute(app, {
    authenticate: async req => { req.user = { id: "me", email: null }; },
    load: async (id, offset) => {
      calls.push([id, offset]);
      if (!offset) throw new Error("private");
      return [];
    },
  });
  for (const q of ["owner=other", "offset=-1", "offset=0.1"])
    assert.equal((await app.inject(url + "?" + q)).statusCode, 400);
  const result = await app.inject(url + "?offset=50");
  assert.deepEqual(result.json(), { graph: [] });
  assert.equal(result.headers["cache-control"], "no-store");
  const error = await app.inject(url);
  assert.equal(error.statusCode, 503);
  assert.ok(!error.body.includes("private"));
  assert.deepEqual(calls, [["me", 50], ["me", 0]]);
});
