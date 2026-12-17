import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { buildServer } from "../index.js";
import { itemTitleRoute } from "./item-title.js";

test("title changes use the verified owner, accept reset and hide missing or foreign IDs", async t => {
  const id = "915cbe21-9d7e-42ad-8ef1-52832a393c71";
  const url = "/items/" + id + "/title";
  const server = buildServer();
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } } });
  t.after(async () => { await server.close(); await app.close(); });
  assert.equal((await server.inject({ url, method: "PATCH", payload: { title: "A" } })).statusCode, 401);
  const calls: unknown[] = [];
  await itemTitleRoute(app, {
    authenticate: async req => { req.user = { id: "me", email: null }; },
    update: async (owner, key, title) => {
      calls.push([owner, key, title]);
      if (title === "fail") throw new Error("private");
      return title !== "missing";
    },
  });
  const patch = (payload: object) => app.inject({ url, method: "PATCH", payload });
  for (const payload of [{}, { title: " " }, { title: "a\nb" }, { title: "x".repeat(121) }, { user_id: "you", title: "x" }])
    assert.equal((await patch(payload)).statusCode, 400);
  assert.deepEqual((await patch({ title: "  A  " })).json(), { title: "A" });
  assert.deepEqual((await patch({ title: null })).json(), { title: null });
  assert.deepEqual(calls, [["me", id, "A"], ["me", id, null]]);
  assert.equal((await patch({ title: "missing" })).statusCode, 404);
  const failed = await patch({ title: "fail" });
  assert.equal(failed.statusCode, 503);
  assert.ok(!failed.body.includes("private"));
});
