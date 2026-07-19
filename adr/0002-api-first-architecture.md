# ADR-0002: API-First Architecture

## Status

Accepted

## Date

2026-07-18

## Context

Second Brain's PRD roadmap (Section 16) doesn't stop at a single web
frontend: Phase 2 adds a browser extension, Phase 3 adds mobile
share-sheet/PWA capture, and Phase 4 talks about blending personal and
live-web search. Every one of these is a *new client* that needs the same
underlying capabilities the web app needs — capture an item, trigger
processing, run semantic search, hold a chat session grounded in the user's
own saved material. At the same time, `AI_MEMORY/CODING_STANDARDS.md`
already commits to a folder-level rule: `frontend/` does not talk to the
database or an LLM provider directly, always through the backend. That rule
needed a name and a rationale, not just a convention buried in a folder
description.

## Problem

Should application logic (data access, LLM orchestration, business rules)
live behind a real, independently-callable API that any client consumes —
or should the frontend framework be allowed to reach the database and
external providers directly (e.g., via Next.js Server Actions or server
components calling Supabase in-process)?

## Decision

Second Brain is API-first: `backend/` exposes an HTTP API
(`AI_MEMORY/API_SPEC.md`) that is the *only* path to the database or any
LLM/transcription provider. `frontend/` and `worker/` are both just callers
of that same contract — neither has its own separate route to the data
layer. This is enforced structurally, not just by convention: per
[ADR-0001](0001-use-monorepo.md)'s package boundaries, `frontend/` doesn't
have the Supabase service-role credentials or the LLM provider keys in its
runtime at all (`AI_MEMORY/ARCHITECTURE.md` Section 2; the service-role
client lives at `backend/src/db/supabase.ts`, backend-only).

## Alternatives Considered

### Server-rendered monolith with direct data access from the UI layer

Next.js Server Actions or server components calling Supabase directly from
`frontend/` code, with no separate backend service at all. This is faster
to prototype for a single web client — no separate API process, no
serialization boundary, fewer moving parts for the MVP's first screens. It
was rejected because it would tightly couple every piece of business logic
(validation, LLM orchestration, auth checks) to the Next.js framework
specifically. Phase 2's browser extension and Phase 3's share-sheet capture
would then have no logic to call — they'd have to either re-implement it or
route through Next.js server functions never designed to be called from
outside the app itself.

### GraphQL instead of a REST-style HTTP API

Considered and set aside as unnecessary complexity at this stage: GraphQL's
main advantages (clients fetching exactly the fields they need, one
endpoint instead of many) matter most with several independent frontend
teams with different data needs. At MVP, there's one client, and
`AI_MEMORY/API_SPEC.md`'s REST-style routes are simpler to document, test,
and reason about with Fastify's built-in JSON-schema validation
([ADR-0003](0003-fastify-backend.md)). Not ruled out permanently — worth
revisiting if Phase 2/3's additional clients end up wanting meaningfully
different data shapes from the same underlying resources.

## Consequences

Every future client this project's roadmap calls for — browser extension,
mobile share-sheet, eventually a native app if that's ever revisited (see
Decision #1 in `AI_MEMORY/DECISIONS.md`) — is a new *caller* of the existing
API, not a reimplementation of capture/tagging/search/chat logic. The
backend becomes independently testable without any UI involved at all,
which is what makes `AI_MEMORY/CODING_STANDARDS.md`'s testing policy
(happy-path + failure-path test per endpoint) meaningful. Auth checks,
input validation, and rate-limiting have exactly one place to live and be
correct, rather than needing to be re-implemented per client. The cost is
paid immediately: every feature needs an explicit route and schema before
the UI can use it, even when there's only one UI consuming it today.

## Tradeoffs

**Benefits:**
- Phase 2/3 clients are additive, not rewrites — see Context, above.
- Backend is testable and reasoned about independently of any frontend
  framework choice ([ADR-0004](0004-nextjs-frontend.md) becomes a decision
  that's genuinely reversible later, because nothing below the API cares
  what's calling it).
- Security-sensitive credentials (Supabase service-role key, LLM API keys)
  have exactly one place they can live, which is also the one place
  guaranteed to never ship to a browser.
- Consistent, centrally-enforced input validation and error shapes
  (`AI_MEMORY/CODING_STANDARDS.md`, Error Handling Rules).

**Drawbacks:**
- An extra network hop and serialization boundary between UI and data,
  versus calling the database in-process from server-rendered pages.
- More upfront ceremony per feature — a route, a schema, a client call —
  for a single-consumer MVP that doesn't yet need multiple clients to
  justify it.
- Two processes to run locally during development (`frontend/`'s dev
  server and `backend/`'s) instead of one.

## Related ADRs

Depends on [ADR-0001](0001-use-monorepo.md) (the package boundary that
makes this enforceable). [ADR-0003](0003-fastify-backend.md) is the
concrete framework this API is built with. [ADR-0004](0004-nextjs-frontend.md)
is written assuming this ADR — Next.js is chosen as a UI layer calling an
external API, not as a full-stack framework owning the data layer itself.

## References

`AI_MEMORY/ARCHITECTURE.md` Section 1 (system diagram: Frontend → API
Backend → Processing Queue) and Section 2 (folder structure, "no direct
database or LLM API calls from `frontend/`"). `AI_MEMORY/API_SPEC.md` for
the actual contract. PRD Section 16 (roadmap — Phase 2/3 clients this
decision is made for) and PRD Section 10 (system architecture, high level).
