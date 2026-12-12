import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { buildServer } from "../index.js";
import { chatRoute } from "./chat.js";
import { InvalidChatResponse } from "../services/rag-chat.js";

test("production chat requires a bearer token", async t => {
  const app = buildServer();
  t.after(() => app.close());
  assert.equal((await app.inject({ method: "POST", url: "/chat", payload: { question: "Where?" } })).statusCode, 401);
});

test("chat route validates input and distinguishes model failure from bad output", async t => {
  const app = Fastify({ ajv: { customOptions: { removeAdditional: false } } });
  t.after(() => app.close());
  let enabled = false;
  let expectedSettings: object = {};
  await app.register(async scope => chatRoute(scope, {
    authenticate: async request => { request.user = { id: "owner", email: null }; },
    enabled: () => enabled,
    ask: async (owner, question, settings) => {
      assert.equal(owner, "owner");
      if (question === "bad answer") throw new InvalidChatResponse("Invalid citations.");
      if (question === "offline") throw new Error("Backend model unavailable.");
      assert.equal(question, "Where?");
      assert.deepEqual(settings, expectedSettings);
      return { status: "insufficient_context", answer: "No evidence.", citations: [] };
    },
  }));
  const post = (payload: object) => app.inject({ method: "POST", url: "/chat", payload });
  assert.equal((await post({ question: "Where?" })).json().error.code, "CHAT_DISABLED");
  enabled = true;
  for (const payload of [{ question: " " }, { question: "x".repeat(1001) }, { question: "ok", user_id: "other" }]) {
    assert.equal((await post(payload)).statusCode, 400);
  }
  const ok = await post({ question: "  Where? " });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers["cache-control"], "no-store");
  assert.equal(ok.json().status, "insufficient_context");
  assert.equal((await post({ question: "bad answer" })).statusCode, 502);
  assert.equal((await post({ question: "offline" })).statusCode, 503);
  expectedSettings = { detail: "brief", format: "bullets" };
  assert.equal((await post({ question: "/short /fmt bullets Where?" })).statusCode, 200);
  for (const [question, code] of [
    ["/brief /deep Where?", "CONFLICTING_COMMANDS"],
    ["/format table Where?", "INVALID_PARAMETER"],
  ]) {
    const response = await post({ question });
    assert.equal(response.statusCode, 400);
    assert.equal(response.json().error.code, code);
  }
});
