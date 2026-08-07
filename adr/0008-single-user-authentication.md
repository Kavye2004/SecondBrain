# ADR-0008: Single-User Authentication via Supabase Auth

## Status

Accepted

## Date

2026-08-06

## Context

`AI_MEMORY/DECISIONS.md` Decision #6 already settled the shape of auth for
this project at a high level: single-user for the MVP, no multi-tenant
support, "auth can stay simple (email/password or magic link) rather than
building tenant isolation prematurely." PRD Section 4 puts it even more
plainly: "design for a single user (you) — auth can be a single hardcoded
account or simple email/password, not a full multi-tenant system." Decision
#4 separately committed to Supabase as the combined Postgres + Auth +
Storage provider specifically to avoid standing up a separate identity
system for a solo project.

What neither of those settled is the concrete mechanism: how a request
actually proves who it's from, which routes require that proof, and how
"single-user" gets enforced in code rather than only by convention. That's
what was still open going into Phase 0's last remaining feature, and what
this ADR settles. `ARCHITECTURE.md` Section 2's folder tree and
[ADR-0003](0003-fastify-backend.md) both already anticipated the answer
living in `backend/src/plugins/`, once something got built there.

## Problem

How should Second Brain's backend verify who a request is from, and how
should the single-user model in Decision #6 be enforced at the application
layer rather than left implicit?

## Decision

Every protected route requires a Supabase Auth access token sent as
`Authorization: Bearer <token>`. The backend verifies it server-side by
calling `supabase.auth.getUser(token)` — the officially supported way to
ask Supabase's own Auth server "is this token valid, and whose is it" —
rather than decoding and checking the JWT signature locally. On success,
the route sees `request.user = { id, email }`; on failure (missing header,
invalid or expired token), the route replies `401 UNAUTHORIZED` before the
handler ever runs.

The backend does not expose its own login endpoint. There is no
`POST /auth/login` in `backend/src/routes/`. The developer authenticates
directly against Supabase — today via the Supabase dashboard or Supabase's
own `/auth/v1/token` REST endpoint (see this step's Manual Tests), and
later via the frontend's `supabase-js` client once Phase 1 builds a UI —
and passes the resulting access token straight through to this backend.

Single-user enforcement gets two layers, not one. The primary control is
outside this codebase entirely: disabling public sign-ups on the Supabase
project itself, so only one account can ever exist. The second, optional
layer is `AUTH_ALLOWED_EMAIL` — an environment variable that, when set,
rejects any otherwise-valid token whose account email doesn't match it.
Unset, that second check is skipped; the dashboard setting is still the
real boundary. This is deliberately defense-in-depth, not the primary
mechanism — see Tradeoffs.

`POST /items` and `GET /items` (the only routes that exist so far) are both
protected. `GET /health` is not, and no future health/readiness check
should be — a liveness probe that itself requires credentials defeats its
own purpose.

## Alternatives Considered

### A backend-owned `POST /auth/login` proxy

Wrap `supabase.auth.signInWithPassword()` in a `backend/src/routes/auth.ts`
endpoint, so the developer (and later the frontend) talks only to this
backend, never to Supabase directly. Rejected for now: it would need the
project's anon key wired into `backend/.env` and its own request-validation
and tests, to duplicate a capability Supabase already exposes directly and
that PRD Section 13's own API surface never lists (no `/auth/*` route
appears there). Phase 0 doesn't need it — the two ways to get a token
documented in this step's Manual Tests (the dashboard, or calling
Supabase's endpoint directly) are enough until Phase 1 actually builds
login UI, at which point the frontend will use `supabase-js` directly
rather than needing a backend proxy at all. Revisit only if a concrete
reason to route login through this backend shows up (e.g., custom
pre-login validation this backend needs to run).

### Local JWT verification (`jsonwebtoken` / `jose` + the project's JWT secret)

Decode and check the token's signature locally instead of asking
Supabase's Auth server. Would save one network round-trip per protected
request. Rejected per `PROJECT_PRINCIPLES.md`'s Dependency Policy: it adds
a new dependency and a new secret (the JWT signing secret) that has to be
kept in `.env` and rotated in step with Supabase's own dashboard, for a
latency win a single local developer's request volume doesn't need.
Revisit if this backend ever serves latency-sensitive or high-frequency
traffic — at that point `supabase.auth.getUser()`'s per-request round-trip
becomes a real cost instead of a rounding error.

### Cookie-based sessions

Issue this backend's own session cookie after login instead of using
bearer tokens. Rejected as a worse fit for an API-first backend
([ADR-0002](0002-api-first-architecture.md)) that PRD Section 16's roadmap
already has other, non-browser clients calling into eventually (a mobile
share-sheet target, potentially a CLI) — those don't carry cookies the way
a browser does, but they can all send an `Authorization` header the same
way. Bearer tokens are also what `supabase-js` already hands back natively;
matching that shape means the frontend's future integration is "pass the
token through," not "translate Supabase's session into this backend's own
cookie format."

### No application-level single-user check at all (dashboard toggle only)

Rely solely on Supabase's "disable sign-ups" project setting, with no
`AUTH_ALLOWED_EMAIL` equivalent in code. Simpler, and arguably sufficient —
Decision #6 explicitly warns against "building tenant isolation
prematurely." Rejected as the sole mechanism because it's a single point of
failure sitting entirely outside this repo's version control: someone (or
some future session) toggling that dashboard setting, or a second Supabase
Auth user existing for any reason, silently turns this into an
unintentionally multi-tenant app with zero code signaling that anything
changed. `AUTH_ALLOWED_EMAIL` is one `if` statement, optional, and does not
replace the dashboard control — it's cheap insurance underneath it, not a
rebuild of the tenant-isolation work Decision #6 was right to defer.

## Consequences

Every future protected route follows the same shape: register the route
with `preHandler: authenticate` (the injectable preHandler from
`backend/src/plugins/auth.ts`), and read `request.user.id`/`request.user.email`
once inside the handler. No route needs to know anything about Supabase,
tokens, or JWTs directly — that's fully contained in `db/auth.ts`,
`services/auth.ts`, and `plugins/auth.ts`.

`item.user_id` is now set on every insert and every list query is scoped to
it (see `AI_MEMORY/DATABASE_SCHEMA.md` and Decision #12). The database
column itself is still nullable (`database/migrations/0001_create_item_table.sql`)
— tightening it to `not null references auth.users(id)` is deliberately
deferred to a follow-up migration, once the developer has an actual
`auth.users` row to reference and has decided what to do with any
pre-auth rows that have `user_id = null`. That migration is a known,
tracked follow-up (`AI_MEMORY/TASK_CONTEXT.md`), not part of this decision.

This sets up Phase 1's frontend auth: whatever login UI gets built there
will use `supabase-js` directly and simply hand the resulting access token
to this backend exactly as documented here, needing no new backend
capability to support it.

## Tradeoffs

**Benefits:**
- No new dependency, no JWT secret to manage or rotate outside Supabase's
  own dashboard — smallest reasonable surface area for a solo project.
- Backend and (eventual) frontend both authenticate against Supabase the
  same way `supabase-js` already expects, so Phase 1 doesn't need to
  translate between two different session shapes.
- The repository/service/plugin split (`db/auth.ts` → `services/auth.ts` →
  `plugins/auth.ts`) is fully unit-testable with fake objects, consistent
  with Decision #11 — no live Supabase project needed to run `npm test`.

**Drawbacks:**
- One extra network round-trip to Supabase's Auth server per protected
  request, versus local signature verification. Not measured or expected
  to matter at this project's current scale; flagged above as the
  condition under which it should be revisited.
- `AUTH_ALLOWED_EMAIL` is optional and easy to forget to set — it fails
  open (any valid Supabase Auth user in the project is accepted) rather
  than failing closed, if left unset. Documented prominently in
  `.env.example` and this step's Manual Tests specifically because of that.
- No backend login endpoint means the developer needs one of two slightly
  manual paths (dashboard, or a direct `curl` to Supabase) to get a token
  for testing until Phase 1's frontend exists. Acceptable for a
  single-developer Phase 0 tool; would need revisiting if anyone other
  than the developer ever needs to test this backend before Phase 1 ships.

## Related ADRs

Builds directly on [ADR-0002](0002-api-first-architecture.md) (bearer
tokens fit a non-browser client the way cookies wouldn't) and
[ADR-0003](0003-fastify-backend.md) (which already named
`backend/src/plugins/` as where auth would eventually live). Uses the same
repository-pattern testability approach `AI_MEMORY/DECISIONS.md` Decision
#11 established for `db/items.ts` / `services/items.ts`. None of these are
superseded by this ADR — it fills in the gap they each left open.

## References

- `AI_MEMORY/DECISIONS.md` Decision #6 (single-user auth, MVP scope) and
  Decision #12 (this ADR's companion log entry)
- `AI_MEMORY/ARCHITECTURE.md` Section 2 (folder tree, `plugins/`) and
  Section 8 (Authentication Flow)
- `AI_MEMORY/API_SPEC.md` (protected-route error responses)
- `PRD/second-brain-app-PRD.md` Section 4 (single-user framing) and
  Section 13 (API surface — no `/auth/*` route listed)
- [Supabase Auth: Server-side rendering / verifying a user's JWT](https://supabase.com/docs/guides/auth/server-side/nextjs) —
  general pattern reference for `supabase.auth.getUser(token)`; this
  project doesn't use SSR, but the token-verification call is the same.
