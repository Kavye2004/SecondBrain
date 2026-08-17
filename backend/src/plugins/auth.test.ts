import { test } from "node:test";
import assert from "node:assert/strict";
import { createAuthPreHandler } from "./auth.js";
import type { AuthenticateResult } from "../services/auth.js";

// A minimal fake of the two FastifyRequest/FastifyReply members
// requireAuth actually touches (headers.authorization, log.warn, plus the
// mutable `user` property it sets on success) and the two FastifyReply
// members it calls (code, send). Not a real Fastify instance — this tests
// the preHandler's own branching logic in isolation, the same way
// services/items.test.ts tests business logic against a fake repository
// instead of a live database. Route-level wiring (that items.ts actually
// registers this as a preHandler and returns 401 through a real Fastify
// app) is covered separately in routes/items.test.ts.
//
// `log.warn` captures its call args (rather than a no-op) so tests can
// assert on exactly what gets logged — added alongside the fix documented
// in auth.ts's own comment, to cover the specific gap that fix closes.
function fakeRequest(authorization?: string) {
  const warnCalls: unknown[] = [];
  return {
    headers: { authorization },
    log: {
      warn: (...args: unknown[]) => {
        warnCalls.push(args);
      },
    },
    warnCalls,
    user: undefined as { id: string; email: string | null } | undefined,
  };
}

function fakeReply() {
  const calls: { code?: number; body?: unknown } = {};
  return {
    code(statusCode: number) {
      calls.code = statusCode;
      return this;
    },
    send(body: unknown) {
      calls.body = body;
      return this;
    },
    calls,
  };
}

test("requireAuth: missing Authorization header -> 401, request.user not set", async () => {
  // Uses the REAL default authenticateRequest — safe because the
  // missing-token branch returns before ever calling the repository, so
  // this never touches Supabase (see services/auth.test.ts for the same
  // guarantee at the service layer).
  const requireAuth = createAuthPreHandler();
  const request = fakeRequest(undefined);
  const reply = fakeReply();

  await requireAuth(request as never, reply as never);

  assert.equal(reply.calls.code, 401);
  assert.equal((reply.calls.body as { error: { code: string } }).error.code, "UNAUTHORIZED");
  assert.equal(request.user, undefined);
});

test("requireAuth: fake authenticate reports invalid_token -> 401, logs the reason AND the underlying error", async () => {
  const fakeAuthenticate = async (): Promise<AuthenticateResult> => ({
    ok: false,
    reason: "invalid_token",
    error: "expired",
  });
  const requireAuth = createAuthPreHandler(fakeAuthenticate);
  const request = fakeRequest("Bearer expired-token");
  const reply = fakeReply();

  await requireAuth(request as never, reply as never);

  assert.equal(reply.calls.code, 401);
  assert.equal(request.user, undefined);
  // The specific gap this test guards against: before the fix this
  // covers, the warn log only ever carried `{ reason }` — never the
  // underlying `error` string, which is the one piece of information that
  // actually distinguishes "Supabase rejected this token" from "the
  // request to Supabase's Auth server itself failed" (e.g. a network
  // problem — see auth.ts's own comment on this log line, and
  // AI_MEMORY/CHANGELOG.md for the manual-validation session that found
  // this gap). Asserting the full logged object, not just its presence,
  // is deliberate: a looser assertion (e.g. "warn was called") wouldn't
  // have caught the original bug at all.
  assert.deepEqual(request.warnCalls, [
    [{ reason: "invalid_token", error: "expired" }, "Authentication failed"],
  ]);
});

test("requireAuth: invalid_token with no underlying error message still logs cleanly (no stray `error` key)", async () => {
  const fakeAuthenticate = async (): Promise<AuthenticateResult> => ({
    ok: false,
    reason: "invalid_token",
  });
  const requireAuth = createAuthPreHandler(fakeAuthenticate);
  const request = fakeRequest("Bearer some-token");
  const reply = fakeReply();

  await requireAuth(request as never, reply as never);

  assert.equal(reply.calls.code, 401);
  assert.deepEqual(request.warnCalls, [
    [{ reason: "invalid_token" }, "Authentication failed"],
  ]);
});

test("requireAuth: fake authenticate reports forbidden_user -> 401, logs the reason with no `error` key", async () => {
  const fakeAuthenticate = async (): Promise<AuthenticateResult> => ({
    ok: false,
    reason: "forbidden_user",
  });
  const requireAuth = createAuthPreHandler(fakeAuthenticate);
  const request = fakeRequest("Bearer someone-elses-token");
  const reply = fakeReply();

  await requireAuth(request as never, reply as never);

  assert.equal(reply.calls.code, 401);
  assert.equal(request.user, undefined);
  // `forbidden_user` never carries an `error` field on AuthenticateResult
  // (it's specific to `invalid_token` — see services/auth.ts) — confirms
  // the spread in auth.ts's log line doesn't add a stray `error: undefined`
  // key for reasons that never have one.
  assert.deepEqual(request.warnCalls, [
    [{ reason: "forbidden_user" }, "Authentication failed"],
  ]);
});

test("requireAuth: fake authenticate succeeds -> request.user is set, reply untouched", async () => {
  const fakeUser = { id: "00000000-0000-0000-0000-0000000000aa", email: "dev@example.com" };
  const fakeAuthenticate = async (): Promise<AuthenticateResult> => ({ ok: true, user: fakeUser });
  const requireAuth = createAuthPreHandler(fakeAuthenticate);
  const request = fakeRequest("Bearer good-token");
  const reply = fakeReply();

  await requireAuth(request as never, reply as never);

  assert.deepEqual(request.user, fakeUser);
  assert.equal(reply.calls.code, undefined);
  assert.equal(reply.calls.body, undefined);
});
