import assert from "node:assert/strict";
import { test } from "node:test";
import { searchIndex } from "../frontend/app/search-api";

const session = { api: "http://127.0.0.1:4000", token: "fixture" };

test("blank, oversized, non-string and signed-out queries stay local", async () => {
  let calls = 0;
  const request = async () => { calls++; return Response.json({ items: [] }); };
  for (const query of ["   ", "q".repeat(301), {}, null]) {
    assert.ok("error" in await searchIndex(query, session, request));
  }
  assert.ok("error" in await searchIndex("query", null, request));
  assert.equal(calls, 0);
});

test("forwards the session and one encoded query, preserving rank and projecting safe fields", async () => {
  const items = ["b", "a"].map(id => ({ id, title: null, source_type: "text", excerpt: "rain" }));
  const q = "雨 & tea + #1?limit=2";
  const result = await searchIndex(" " + q + " ", session, async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin + url.pathname, session.api + "/search");
    assert.deepEqual([...url.searchParams], [["q", q]]);
    assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer fixture");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    return Response.json({ items: items.map(item => ({ ...item, private: "secret" })) });
  });
  assert.deepEqual(result, { items });
});

test("handles the boundary and empty results", async () => {
  assert.deepEqual(await searchIndex("a".repeat(300), session, async () =>
    Response.json({ items: [] })), { items: [] });
});

test("distinguishes disabled search, access failures and outages without exposing raw errors", async () => {
  for (const [status, code, expected] of [
    [400, "", "300"], [401, "", "expired"], [403, "", "account"], [429, "", "Wait"],
    [503, "SEARCH_DISABLED", "disabled"], [503, "SEARCH_UNAVAILABLE", "unavailable"],
    [200, "", "unavailable"],
  ] as const) {
    const result = await searchIndex("q", session, async () =>
      Response.json({ items: [null], error: { code, message: "secret" } }, { status }));
    assert.ok("error" in result && result.error.includes(expected) && !result.error.includes("secret"));
  }
  const offline = await searchIndex("q", session, async () => { throw Error("secret"); });
  assert.ok("error" in offline && !offline.error.includes("secret"));
});
