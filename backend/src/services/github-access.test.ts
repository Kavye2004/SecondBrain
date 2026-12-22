import { test } from "node:test";
import assert from "node:assert/strict";
import { githubFlows, matchesGithub } from "./github-access.js";
import Fastify from "fastify";
import { accountsRoute } from "../routes/accounts.js";

test("GitHub attempts are isolated, consumed once and expire", () => {
  const map = githubFlows<string>();
  const a = map.start("alice", 0), b = map.start("bob", 1);
  assert.notEqual(a,b);
  assert.equal(map.take("missing", 2), null);
  assert.equal(map.take(a, 599999), "alice");
  assert.equal(map.take(a, 599999), null);
  assert.equal(map.take(b, 600001), null);
});

test("GitHub requires the exact provider subject and confirmed primary email", () => {
  const user = { email: "Me@example.org", email_confirmed_at: "2026-01-01",
    identities: [{ provider: "github", identity_data: { sub: "71" }, id: "71", user_id: "owner", identity_id: "id" }] };
  const email = { email: "me@example.org", verified: true, primary: true };
  assert.equal(matchesGithub(user, 71, [email]), true);
  assert.equal(matchesGithub(user, 72, [email]), false);
  assert.equal(matchesGithub({ ...user, identities: [] }, 71, [email]), false);
  assert.equal(matchesGithub({ ...user, email_confirmed_at: undefined }, 71, [email]), false);
  for (const change of [{ primary: false }, { verified: false }, { email: "someone@example.org" }])
    assert.equal(matchesGithub(user, 71, [{...email,...change}]), false);
});

test("GitHub bridge is private and requires configuration", async () => {
  const env = process.env;
  const secret = "a".repeat(64);
  try {
    for (const origin of ["", "http://example.org", "http://localhost:3000"]) {
      process.env = { ...env, AUTH_ALLOWED_EMAIL: "", SB_GITHUB_ORIGIN: origin };
      const app = Fastify();
      await accountsRoute(app, {secret});
      const request = { method: "POST" as const, url: "/internal/github", payload: { op: "finish", flow: "invalid" } };
      assert.equal((await app.inject(request)).statusCode, 404);
      const result = await app.inject({...request, headers:{authorization:"Bearer " + secret}});
      assert.equal(result.statusCode, origin.includes("localhost") ? 403 : 404);
      await app.close();
    }
  } finally { process.env = env; }
});
