import { test } from "node:test";
import assert from "node:assert/strict";
import { authenticateRequest, extractBearerToken } from "./auth.js";
import type { AuthRepository } from "../db/auth.js";

const fakeUser = { id: "00000000-0000-0000-0000-0000000000aa", email: "dev@example.com" };

test("extractBearerToken: valid header returns the token", () => {
  assert.equal(extractBearerToken("Bearer abc123"), "abc123");
});

test("extractBearerToken: missing header returns null", () => {
  assert.equal(extractBearerToken(undefined), null);
});

test("extractBearerToken: header without 'Bearer ' prefix returns null", () => {
  assert.equal(extractBearerToken("abc123"), null);
});

test("extractBearerToken: 'Bearer' with no token returns null", () => {
  assert.equal(extractBearerToken("Bearer "), null);
  assert.equal(extractBearerToken("Bearer"), null);
});

test("authenticateRequest: missing Authorization header -> missing_token, repo never called", async () => {
  const fakeRepo: AuthRepository = {
    verifyToken: async () => {
      throw new Error("should not be called");
    },
  };

  const result = await authenticateRequest(undefined, fakeRepo);

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, "missing_token");
  }
});

test("authenticateRequest: repo reports an error -> invalid_token", async () => {
  const fakeRepo: AuthRepository = {
    verifyToken: async () => ({ data: null, error: "invalid JWT" }),
  };

  const result = await authenticateRequest("Bearer bad-token", fakeRepo);

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, "invalid_token");
    assert.equal(result.error, "invalid JWT");
  }
});

test("authenticateRequest: happy path returns the user (no AUTH_ALLOWED_EMAIL set)", async () => {
  delete process.env.AUTH_ALLOWED_EMAIL;
  const fakeRepo: AuthRepository = {
    verifyToken: async (token) => {
      assert.equal(token, "good-token");
      return { data: fakeUser, error: null };
    },
  };

  const result = await authenticateRequest("Bearer good-token", fakeRepo);

  assert.equal(result.ok, true);
  if (result.ok) {
    assert.deepEqual(result.user, fakeUser);
  }
});

test("authenticateRequest: AUTH_ALLOWED_EMAIL set and matching -> ok", async () => {
  process.env.AUTH_ALLOWED_EMAIL = "Dev@Example.com"; // mixed case on purpose
  const fakeRepo: AuthRepository = {
    verifyToken: async () => ({ data: fakeUser, error: null }),
  };

  const result = await authenticateRequest("Bearer good-token", fakeRepo);

  assert.equal(result.ok, true);
  delete process.env.AUTH_ALLOWED_EMAIL;
});

test("authenticateRequest: AUTH_ALLOWED_EMAIL set and not matching -> forbidden_user", async () => {
  process.env.AUTH_ALLOWED_EMAIL = "someone-else@example.com";
  const fakeRepo: AuthRepository = {
    verifyToken: async () => ({ data: fakeUser, error: null }),
  };

  const result = await authenticateRequest("Bearer good-token", fakeRepo);

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.reason, "forbidden_user");
  }
  delete process.env.AUTH_ALLOWED_EMAIL;
});
