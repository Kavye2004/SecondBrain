import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { candidate, challenges, linked } from "./google-access.js";

test("Google challenge expires after five minutes and can only be used once", () => {
  const states = challenges();
  const one = states.issue(0), two = states.issue(0);
  assert.notEqual(one, two);
  assert.equal(states.consume("unknown", 1), false);
  assert.equal(states.consume(one, 299999), true);
  assert.equal(states.consume(one, 299999), false);
  assert.equal(states.consume(two, 300000), false);
});

test("Google preflight rejects invalid issuer, audience, nonce, unverified and third-party mailboxes", () => {
  const fields = { iss: "https://accounts.google.com", aud: "client", sub: "123", exp: 500,
    email: "Student@gmail.com", email_verified: true, nonce: createHash("sha256").update("raw").digest("hex") };
  const check = (changes: object) => candidate("a." +
    Buffer.from(JSON.stringify({...fields,...changes})).toString("base64url") + ".b", "client", "raw", 10000);
  assert.deepEqual(check({}), { email: "student@gmail.com", sub: "123" });
  const email = "person@college.example";
  assert.ok(check({ email, hd: "college.example" }));
  for (const change of [{ email }, { email_verified: false }, { iss:"x" }, { exp:10 },
      { aud:"other" }, { azp:"other" }, { nonce:"raw" }, { sub:null }]) assert.equal(check(change), null);
  assert.equal(candidate("garbage","client","raw"), null);
});

test("confirmed Supabase user must have the same email and linked Google subject", () => {
  const expected = { email: "a@gmail.com", sub: "123" };
  const user = { id:"owner", email:expected.email, email_confirmed_at:"now",
    identities:[{provider:"google",identity_data:{sub:"123"}}] };
  assert.ok(linked(user, expected));
  assert.equal(linked({...user, email_confirmed_at:undefined}, expected), false);
  assert.equal(linked({...user, identities:[]}, expected), false);
  assert.equal(linked(user, {...expected, sub:"other"}), false);
  assert.equal(linked(user, {...expected, email:"another@gmail.com"}), false);
});
