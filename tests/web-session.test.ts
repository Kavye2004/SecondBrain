import { test } from "node:test";
import assert from "node:assert/strict";
import { renew, sessionCookies } from "../frontend/app/web-session";

const settings = { url: "https://example.invalid", key: "anon", api: "unused" };
const pair = { access_token: "short", refresh_token: "next", expires_in: 3600 };

test("rotates the cookie pair and coalesces concurrent refreshes", async () => {
  let calls = 0;
  const request: typeof fetch = async (url, init) => {
    calls++;
    assert.equal(String(url), settings.url + "/auth/v1/token?grant_type=refresh_token");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.body, JSON.stringify({ refresh_token: "old" }));
    return Response.json(pair);
  };
  const both = await Promise.all([renew("old", settings, request), renew("old", settings, request)]);
  assert.deepEqual(both, [pair, pair]);
  assert.equal(calls, 1);
  const cookies = sessionCookies(pair, true);
  assert.ok(cookies.every(c => c.httpOnly && c.secure && c.sameSite === "lax"));
  assert.equal(cookies[0].maxAge, 3540);
  assert.equal(cookies[1].value, "next");
  assert.equal(cookies[1].maxAge, undefined);
});

test("rejects incomplete refresh results and distinguishes outages from invalid sessions", async () => {
  assert.equal(await renew("a", settings, async () => Response.json({})), "offline");
  assert.equal(await renew("a", settings, async () => Response.json({}, { status: 503 })), "offline");
  assert.equal(await renew("a", settings, async () =>
    Response.json({ error_code: "refresh_token_not_found" }, { status: 400 })), "expired");
});
