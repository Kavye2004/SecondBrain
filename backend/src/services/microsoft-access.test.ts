import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesMicrosoft } from "./microsoft-access.js";
import { providerFlows } from "./provider-login.js";

const email = "user@example.org";
const info = { sub: "pairwise-id", email };
const identity = { provider: "azure", id: "id", identity_id: "identity", user_id: "owner",
  identity_data: { ...info, email_verified: true } };
const user = { email, email_confirmed_at: "2026-12-22", identities: [identity] };

test("Microsoft sign-in matches the Azure subject and confirmed address", () => {
  assert.equal(matchesMicrosoft(user, { ...info, email: email.toUpperCase() }), true);
  assert.equal(matchesMicrosoft(user, { ...info, sub: "someone-else" }), false);
  assert.equal(matchesMicrosoft(user, { ...info, email: "other@example.org" }), false);
  assert.equal(matchesMicrosoft(user, { sub: info.sub }), false);
  assert.equal(matchesMicrosoft(user, null), false);
});

test("Missing verification or a different provider cannot approve Microsoft login", () => {
  assert.equal(matchesMicrosoft({ ...user, email_confirmed_at: undefined }, info), false);
  assert.equal(matchesMicrosoft({ ...user, identities: [{ ...identity, provider: "github" }] }, info), false);
  for (const claims of [info, { ...info, email_verified: false }, { ...info, email_verified: "true" },
    { ...info, email_verified: true, email: "other@example.org" }]) {
    assert.equal(matchesMicrosoft({ ...user, identities: [{ ...identity, identity_data: claims }] }, info), false);
  }
});

test("GitHub and Microsoft login attempts cannot be exchanged across providers", () => {
  const a = providerFlows<string>(), b = providerFlows<string>();
  const key = a.start("/chat");
  assert.equal(b.take(key), null);
  assert.equal(a.take(key), "/chat");
  assert.equal(a.take(key), null);
});
