import { test } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { accountsRoute } from "./accounts.js";

const secret = "b".repeat(64);
test("no profile or resolver in private mode", async t => {
  const app = Fastify();
  t.after(() => app.close());
  await accountsRoute(app, { secret: "" });
  assert.equal((await app.inject("/account/profile")).statusCode, 404);
});

test("account claims use only the verified owner and preserve case", async t => {
  const previous = process.env.AUTH_ALLOWED_EMAIL;
  delete process.env.AUTH_ALLOWED_EMAIL;
  const app = Fastify();
  t.after(async () => {
    await app.close();
    if (previous !== undefined) process.env.AUTH_ALLOWED_EMAIL = previous;
  });
  const rows = new Map<string, { username: string; first_name: string; last_name: string | null }>();
  await accountsRoute(app, {
    secret,
    authenticate: async (req, reply) => {
      if (!req.headers.authorization) return reply.code(401).send({});
      req.user = { id: req.headers.authorization, email: null };
    },
    own: async id => rows.get(id) ?? null,
    insert: async (id, row) => {
      if (rows.has(id) || [...rows.values()].some(v => v.username.toLowerCase() === row.username.toLowerCase())) return false;
      rows.set(id, row);
      return true;
    },
    lookup: async () => ({ id: "a", email: "alias@example.invalid" }),
  });
  const url = "/account/profile";
  const post = (authorization: string, username: string) => app.inject({ method: "POST", url,
    headers: { authorization }, payload: { user_id: "b", username, first_name: "काव्य", last_name: null } });
  assert.equal((await app.inject(url)).statusCode, 401);
  assert.equal((await post("a","A.B")).statusCode, 400);
  assert.equal((await post("a","Blue_Jay")).statusCode, 201);
  assert.equal((await post("b","blue_jay")).statusCode, 409);
  assert.equal((await post("a","other")).statusCode, 409);
  const read = async (authorization: string) => (await app.inject({ url, headers: { authorization } })).json().profile;
  assert.deepEqual(await read("a"), { first_name: "काव्य", last_name: null, username: "Blue_Jay" });
  assert.equal(await read("b"), null);
  const resolve = (authorization: string, remoteAddress = "127.0.0.1") => app.inject({
    method: "POST", url: "/internal/account", headers: { authorization }, remoteAddress, payload: { username: "blue_jay" },
  });
  for (const response of [await resolve(""), await resolve("Bearer " + "a".repeat(64)),
    await resolve("Bearer " + secret, "192.0.2.1")]) {
    assert.equal(response.statusCode, 404);
    assert.ok(!response.body.includes("alias"));
  }
  assert.equal((await resolve("Bearer " + secret)).json().identity.id, "a");
});

test("a private allowlist overrides even a configured account secret", async t => {
  const previous = process.env.AUTH_ALLOWED_EMAIL;
  process.env.AUTH_ALLOWED_EMAIL = "private@example.invalid";
  const app = Fastify();
  t.after(async () => {
    await app.close();
    if (previous === undefined) delete process.env.AUTH_ALLOWED_EMAIL;
    else process.env.AUTH_ALLOWED_EMAIL = previous;
  });
  await accountsRoute(app, { secret });
  assert.equal((await app.inject("/account/profile")).statusCode, 404);
  assert.equal((await app.inject({ method: "POST", url: "/internal/account",
    headers: { authorization: "Bearer " + secret }, payload: { username: "blue_jay" } })).statusCode, 404);
});
