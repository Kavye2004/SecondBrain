import { test } from "node:test";
import assert from "node:assert/strict";
import { challenges, verifiedSession } from "./web-check.js";

test("a fresh signup code supersedes pending signup and consumption is single-use", () => {
  const state = challenges();
  const first = state.start("signup", "a@example.org", "one");
  const second = state.start("signup", "a@example.org", "one");
  assert.notEqual(second, first);
  assert.equal(state.attempt(first, "signup"), null);
  assert.equal(state.attempt(second, "reset"), null);
  assert.equal(state.finish(second, "signup", "a@example.org", "one"), false);
  assert.equal(state.attempt(second, "signup")?.owner, "one");
  assert.equal(state.finish(second, "signup", "a@example.org", "two"), false);
  assert.equal(state.finish(second, "signup", "b@example.org", "one"), false);
  assert.equal(state.finish(second, "reset", "a@example.org", "one"), false);
  assert.equal(state.finish(second, "signup", "a@example.org", "one"), true);
  assert.equal(state.finish(second, "signup", "a@example.org", "one"), false);
  assert.equal(state.attempt(second, "signup"), null);
});
test("expired requests and guesses fail closed", () => {
  const state = challenges();
  const id = state.start("reset", "a@example.org", "a", 10);
  for (let i = 0; i < 5; i++) assert.ok(state.attempt(id, "reset", 11));
  assert.equal(state.attempt(id, "reset", 12), null);
  assert.equal(state.finish(id, "reset", "a@example.org", "a", 300010), false);
  const other = state.start("signup", "b@example.org", "", 1);
  assert.equal(state.attempt(other, "signup", 300001), null);
});
test("only the verified owner and a valid session claim can be approved", () => {
  const id = "63ec7763-2fcb-40dc-9058-62b10046ef70";
  const jwt = "x." + Buffer.from(JSON.stringify({sub:"a",session_id:id})).toString("base64url") + ".x";
  assert.equal(verifiedSession(jwt,"a"), id);
  assert.equal(verifiedSession(jwt,"b"), null);
  assert.equal(verifiedSession("bad","a"), null);
});

test("password approval rejects other methods and missing authentication claims", () => {
  const id = "63ec7763-2fcb-40dc-9058-62b10046ef70";
  const jwt = (amr: unknown) => "x." + Buffer.from(JSON.stringify({sub:"a",session_id:id,amr}))
    .toString("base64url") + ".x";
  for (const method of ["recovery","otp","email/signup","magiclink","oauth","token_refresh"])
    assert.equal(verifiedSession(jwt([{method}]), "a", true), null);
  assert.equal(verifiedSession(jwt(undefined), "a", true), null);
  assert.equal(verifiedSession(jwt([{method:"password"}]), "b", true), null);
  assert.equal(verifiedSession(jwt([{method:"password"}]), "a", true), id);
});
