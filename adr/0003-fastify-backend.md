# ADR-0003: Fastify as the Backend Framework

## Status

Accepted

## Date

2026-07-18

## Context

`AI_MEMORY/DECISIONS.md` Decision #5 already settled Node.js over Python
for the backend language, reasoning that a single language across
`frontend/` (Next.js/React) and `backend/` reduces context-switching for a
solo developer, and that Decision #3's commitment to hosted transcription
and LLM APIs (rather than in-process Python libraries like Whisper's local
model) removes Python's main pull for this specific project. That decision
left a second, narrower question open: which HTTP framework, within
Node.js. [ADR-0002](0002-api-first-architecture.md) already establishes
that this framework carries real weight — it's the *only* path to the
database and to LLM providers, and per `AI_MEMORY/CODING_STANDARDS.md` it
needs to validate and sanitize every input at the API boundary, return
consistent error shapes, and handle I/O-heavy routes (file uploads,
streaming chat responses) without blocking.

## Problem

Which Node.js HTTP framework should `backend/` be built on?

## Decision

Fastify. Every route in `backend/src/routes/` is a Fastify route; the
service-role Supabase client, error handling, and (once built) auth all
attach as Fastify plugins, per the `backend/src/plugins/` convention in
`AI_MEMORY/ARCHITECTURE.md` Section 2.

## Alternatives Considered

### Express

The default choice for most Node APIs and by far the largest ecosystem —
the most tutorials, the most Stack Overflow answers, the easiest to hire
for if this project ever stopped being solo. Rejected as the primary
framework because it has no built-in request/response schema validation;
`AI_MEMORY/CODING_STANDARDS.md`'s requirement to "validate and sanitize all
user input at the API boundary" would need a separate library (e.g. `zod`
or `joi`) wired in by hand on every route, rather than being close to the
framework's own request-handling path. Express is also measurably slower
than Fastify on I/O-heavy routes under load, which matters directly for
file uploads and streaming chat responses — the two request types this
project's own `CODING_STANDARDS.md` calls out by name as needing good
performance.

### Koa

A minimal, modern successor to Express from the same core team, with a
cleaner middleware model (`async`/`await` native from the start rather than
retrofitted). Rejected for the same core reason as Express: no built-in
schema validation, and an even smaller plugin ecosystem to fill that gap
than Express has — it would have meant more hand-rolled infrastructure for
a solo developer to maintain, not less.

### NestJS

A full, opinionated, batteries-included framework (dependency injection,
decorators, a module system modeled loosely on Angular). It would provide
more structure out of the box than this project's API surface currently
needs — decorator-based routing and DI add real value at the scale of a
large team's API with dozens of interacting modules, but for a handful of
resources (`item`, and eventually `project`, `chat-session`) at MVP, that
structure is overhead without a matching benefit. Its steeper learning
curve was also weighed against `.meta/PROJECT_PRINCIPLES.md`'s preference
for boring, explainable code over more powerful but more opaque tooling.

### Hono

An extremely fast, small, edge-first framework with a growing but still
young ecosystem. Attractive for its performance and its portability across
Node, Deno, and edge runtimes, but its plugin/validation ecosystem is less
mature than Fastify's for the specific things this project needs out of
the box (schema validation, a large existing plugin catalog for auth,
CORS, rate limiting). Fastify's plugin architecture already covers those
needs today without betting on a younger ecosystem catching up.

## Consequences

Every route can declare a JSON schema for its request and response, which
Fastify validates automatically before the handler runs — this is what
makes `AI_MEMORY/CODING_STANDARDS.md`'s API-boundary validation requirement
enforceable by the framework itself rather than by developer discipline
alone, and it opens the door to generating OpenAPI documentation (and,
eventually, a typed client for a future browser extension or mobile client,
per [ADR-0002](0002-api-first-architecture.md)'s Phase 2/3 motivation) from
those same schemas later, without redoing the work. The plugin architecture
keeps auth, error handling, and the database client as separate, testable
units under `backend/src/plugins/` rather than tangled into route handlers.
The cost is a smaller hiring/tutorial pool than Express, which matters if
this project ever stops being solo-maintained.

## Tradeoffs

**Benefits:**
- Built-in schema validation enforces `AI_MEMORY/CODING_STANDARDS.md`'s
  input-validation and consistent-error-shape rules at the framework level.
- Strong default performance on I/O-heavy routes (file upload, streaming
  chat) — the specific workload Decision #5 named as a reason to prefer
  Fastify over Express.
- Plugin system keeps cross-cutting concerns (auth, DB client, error
  handling) modular, matching the `backend/src/plugins/` folder convention
  already committed to in `AI_MEMORY/ARCHITECTURE.md`.
- Schema-first routes are a natural foundation for auto-generated API docs
  or a typed client later, at no extra modeling cost now.

**Drawbacks:**
- Smaller community and hiring pool than Express — fewer existing answers
  to any given problem, more first-principles debugging.
- Schema-based validation has its own learning curve versus Express's more
  ad hoc, middleware-based style.
- Fewer third-party middleware packages exist "for Fastify specifically"
  than exist "for Express," though Fastify's own plugin ecosystem covers
  this project's current needs (CORS, rate limiting, multipart uploads).

## Related ADRs

Implements the framework layer for [ADR-0002](0002-api-first-architecture.md).
Paired with [ADR-0005](0005-typescript-everywhere.md) — Fastify's schema
validation and TypeScript's static types are complementary, not
redundant: schemas validate data crossing the network boundary at runtime;
TypeScript checks code correctness at compile time.

## References

`AI_MEMORY/DECISIONS.md` Decision #5 (Node.js over Python — the decision
this ADR narrows). `AI_MEMORY/ARCHITECTURE.md` Section 2 (`backend/src/plugins/`
convention) and Section 4 (Backend Architecture). `AI_MEMORY/CODING_STANDARDS.md`
(Error Handling Rules, Security Standards, Performance Guidelines). Fastify
documentation: https://fastify.dev
