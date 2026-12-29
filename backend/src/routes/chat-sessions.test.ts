import { test } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { chatRoute } from "./chat.js";
import { buildServer } from "../index.js";

const id = "915cbe21-9d7e-42ad-8ef1-52832a393c71";
const path = "/chat/sessions/" + id + "/messages";

test("session routes require bearer auth", async t => {
  const app = buildServer();
  t.after(() => app.close());
  for (const url of ["/chat/sessions", path]) {
    for (const method of ["GET", "POST"] as const) {
      assert.equal((await app.inject({ method, url })).statusCode, 401);
    }
  }
});

test("saved exchanges are scoped to the owner and single-turn chat stays ephemeral", async t => {
  const app = Fastify();
  t.after(() => app.close());
  let user = "owner";
  let calls = 0;
  const session = { id, scope: "all", created_at: new Date().toISOString() };
  const turns: any[] = [];
  const response = { status: "answered" as const, answer: "- closet", citations: [
    { label: 1, item_id: "note", source_type: "text", title: null, excerpt: "closet" },
  ] };
  await chatRoute(app, {
    authenticate: async request => { request.user = { id: user, email: null }; },
    enabled: () => true,
    ask: async (owner, question, settings) => {
      calls++;
      assert.equal(owner, "owner");
      assert.equal(question, "Where?");
      assert.equal(settings?.format, "bullets");
      return response;
    },
    store: {
      create: async () => session,
      list: async owner => owner === "owner" ? [session] : [],
      lookup: async (owner, key) => owner === "owner" && key === id ? { custom_title: null } : null,
      remove: async () => false, pin: async () => false, rename: async () => false,
      save: async (owner, key, question, result) => {
        assert.equal(owner, "owner");
        assert.equal(key, id);
        turns.push({ question, result });
      },
      history: async () => turns,
      recent: async () => turns.slice().reverse(),
    },
  });
  const payload = { question: "/format bullets Where?" };
  const post = (url: string) => app.inject({ method: "POST", url, payload });
  assert.equal((await app.inject({ method: "POST", url: "/chat/sessions" })).statusCode, 201);
  assert.equal((await post("/chat")).statusCode, 200);
  assert.equal(turns.length, 0);
  assert.deepEqual((await post(path)).json(), response);
  const history = await app.inject(path);
  assert.equal(history.headers["cache-control"], "no-store");
  assert.deepEqual(history.json().turns, [{ ...payload, result: response }]);
  user = "other";
  assert.deepEqual((await app.inject("/chat/sessions")).json().sessions, []);
  assert.equal((await app.inject(path)).statusCode, 404);
  assert.equal((await post(path)).statusCode, 404);
  assert.equal(calls, 2);
  assert.equal(turns.length, 1);
});

test("the session route checks ownership before history and saves the original follow-up", async t => {
  const app = Fastify();
  t.after(() => app.close());
  let owns = false;
  let reads = 0;
  let saved = "";
  const question = "/format bullets When might I need it?";
  const result = { status: "answered" as const, answer: "closet", citations: [
    { label: 1, item_id: "note", source_type: "text", title: null, excerpt: "closet" },
  ] };
  await chatRoute(app, {
    authenticate: async request => { request.user = { id: "owner", email: null }; },
    enabled: () => true,
    store: {
      create: async () => ({ id, scope: "all", created_at: "" }),
      list: async () => [],
      history: async () => [],
      lookup: async () => owns ? { custom_title: null } : null,
      remove: async () => false, pin: async () => false, rename: async () => false,
      recent: async (owner, session) => {
        reads++;
        assert.equal(owner, "owner");
        assert.equal(session, id);
        return [{ question: "/brief Where is my umbrella?", result }];
      },
      save: async (_owner, _id, input) => { saved = input; },
    },
    ask: async (_owner, input, settings, _retrieve, _generate, topic) => {
      assert.equal(input, "When might I need it?");
      assert.deepEqual(settings, { format: "bullets" });
      assert.deepEqual(topic, { question: "Where is my umbrella?", itemId: "note" });
      return { ...result, answer: "- rainy mornings" };
    },
  });
  const post = () => app.inject({ method: "POST", url: path, payload: { question } });
  assert.equal((await post()).statusCode, 404);
  assert.equal(reads, 0);
  owns = true;
  assert.equal((await post()).json().answer, "- rainy mornings");
  assert.equal(saved, question);
  assert.equal(reads, 1);
});

test("search and rename require authentication", async t => {
  const app = buildServer();
  t.after(() => app.close());
  assert.equal((await app.inject({ method: "DELETE", url: "/chat/sessions/" + id })).statusCode, 401);
  assert.equal((await app.inject({ method: "PATCH", url: "/chat/sessions/" + id + "/pin", payload: { pinned: true } })).statusCode, 401);
  assert.equal((await app.inject({ method: "PATCH", url: "/chat/sessions/" + id, payload: { title: "Test" } })).statusCode, 401);
  assert.equal((await app.inject({ method: "POST", url: "/chat/sessions/search", payload: { query: "a" } })).statusCode, 401);
});

test("history search and renaming use the authenticated account, reject invalid fields and allow a reset", async t => {
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } } });
  t.after(() => app.close());
  let owner = "one";
  const seen: unknown[] = [];
  const session = { id, created_at: "2026-12-01", scope: "all" };
  await chatRoute(app, {
    authenticate: async request => { request.user = { id: owner, email: null }; },
    store: {
      list: async (user, offset, query) => {
        seen.push([user, offset, query]);
        return user === "one" ? [session] : [];
      },
      remove: async (user, key) => user === "one" && key === id,
      pin: async (user, key) => user === "one" && key === id,
      rename: async (user, key, title) => { seen.push([user, key, title]); return user === "one" && key === id; },
      lookup: async () => null, create: async () => session, save: async () => {},
      recent: async () => [], history: async () => [],
    },
  });
  const rename = (title: string | null) => app.inject({ method: "PATCH", url: "/chat/sessions/" + id, payload: { title } });
  const search = (query: string) => app.inject({ method: "POST", url: "/chat/sessions/search", payload: { query, offset: 50 } });
  for (const value of ["   ", "x".repeat(121)]) {
    assert.equal((await rename(value)).statusCode, 400);
    assert.equal((await search(value)).statusCode, 400);
  }
  assert.equal((await rename("  प्रवाह  ")).json().title, "प्रवाह");
  assert.equal((await rename(null)).json().title, null);
  const page = await search("  100%  ");
  assert.equal(page.headers["cache-control"], "no-store");
  assert.equal(page.json().sessions[0].id, id);
  assert.deepEqual(seen, [["one", id, "प्रवाह"], ["one", id, null], ["one", 50, "100%"]]);
  const url = "/chat/sessions/" + id;
  const pin = (pinned: boolean) => app.inject({ method: "PATCH", url: url + "/pin", payload: { pinned } });
  const remove = () => app.inject({ method: "DELETE", url });
  assert.equal((await pin(true)).json().pinned, true);
  assert.equal((await pin(false)).json().pinned, false);
  assert.equal((await app.inject({ method: "DELETE", url, payload: { user_id: "one" } })).statusCode, 400);
  assert.equal((await remove()).statusCode, 204);
  owner = "two";
  assert.equal((await remove()).statusCode, 404);
  assert.equal((await pin(true)).statusCode, 404);
  assert.equal((await rename("taken")).statusCode, 404);
  assert.deepEqual((await search("topic")).json().sessions, []);
});
