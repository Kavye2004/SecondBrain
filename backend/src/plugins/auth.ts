import type { FastifyReply, FastifyRequest } from "fastify";
import { authenticateRequest, type AuthenticatedUser } from "../services/auth.js";

// Module augmentation so `request.user` is a known, typed property
// everywhere a route handler runs after this preHandler — no `as` casts
// needed in routes/items.ts or any future protected route.
declare module "fastify" {
  interface FastifyRequest {
    user?: AuthenticatedUser;
  }
}

export type AuthPreHandler = (
  request: FastifyRequest,
  reply: FastifyReply
) => Promise<void>;

// Factory, not a single exported constant — mirrors the same
// constructor-injection pattern services/items.ts and db/items.ts already
// use (CODING_STANDARDS.md → Testability / Dependency Injection):
// `authenticate` is a normal parameter defaulting to the real
// `authenticateRequest`, so `createAuthPreHandler(fakeAuthenticateRequest)`
// in a test exercises this preHandler's own branching (which status code
// for which failure reason, whether `request.user` gets set) without ever
// reaching a live Supabase project. Production code (routes/items.ts)
// calls `createAuthPreHandler()` with no arguments and gets the real one.
export function createAuthPreHandler(
  authenticate: typeof authenticateRequest = authenticateRequest
): AuthPreHandler {
  return async function requireAuth(request, reply) {
    const result = await authenticate(request.headers.authorization);

    if (result.ok) {
      request.user = result.user;
      return;
    }

    // CODING_STANDARDS.md Error Handling Rules: consistent { error: {
    // code, message } } shape. `forbidden_user` still returns 401 rather
    // than 403 — the single-user model (see services/auth.ts) treats "a
    // real Supabase Auth token that isn't the allowed account" the same as
    // "no valid credentials," rather than confirming to a caller that a
    // *different* account exists and merely isn't authorized. Nothing in
    // this response distinguishes the three failure reasons from each
    // other on the wire; that distinction exists for server-side logging
    // and for this preHandler's own tests, not for the client.
    //
    // `result.error`, when present, is included in the log line — added
    // after a manual-validation session (see AI_MEMORY/CHANGELOG.md, the
    // entry investigating a slow-then-401 report) where this line's
    // previous form (just `{ reason: result.reason }`) made it impossible
    // to tell, from the server's own log, whether a given `invalid_token`
    // meant "Supabase said this token is invalid/expired" or "the request
    // to Supabase's Auth server itself failed" (a network/connectivity
    // problem — db/auth.ts's `verifyToken` surfaces whatever message
    // `supabase.auth.getUser()` returns either way, and those two cases
    // produce very different messages: Supabase's own rejection text
    // versus something like "fetch failed" from a connection that never
    // completed). Both cases were being logged identically as `reason:
    // "invalid_token"` with no way to tell them apart without reproducing
    // the request outside this backend. This doesn't change what gets
    // sent to the client (still the same generic 401 body, on purpose —
    // see the comment above) or how any failure is classified — only what
    // ends up in this backend's own logs.
    request.log.warn(
      { reason: result.reason, ...(result.error ? { error: result.error } : {}) },
      "Authentication failed"
    );
    reply.code(401).send({
      error: {
        code: "UNAUTHORIZED",
        message: "Missing, invalid, or unauthorized credentials. Expected: Authorization: Bearer <token>.",
      },
    });
  };
}
