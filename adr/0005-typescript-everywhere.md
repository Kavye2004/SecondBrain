# ADR-0005: TypeScript Everywhere

## Status

Accepted

## Date

2026-07-18

## Context

[ADR-0001](0001-use-monorepo.md) established `shared/` as a package whose
entire purpose is to let `frontend/`, `backend/`, and `worker/` agree on the
shape of the same entities — `Item`, `Embedding`, `Project`, `ChatSession`,
`ChatMessage` (`AI_MEMORY/DATABASE_SCHEMA.md`) — without redefining them
three times. That only works if there's a language-level mechanism to
define and enforce a shape, not just a convention everyone has to remember
to follow. Separately, this project is maintained solo, across sessions
with real gaps between them, partly by an AI assistant with no memory of
previous sessions (`.meta/CLAUDE_WORKFLOW.md`) — the kind of context that
would normally help a developer notice "wait, this function expects a
different shape than what I'm passing it" isn't reliably available here.

## Problem

Should this project's code (across `frontend/`, `backend/`, `worker/`, and
`shared/`) be written in TypeScript, plain JavaScript, or JavaScript with
JSDoc type annotations?

## Decision

TypeScript, with `strict: true` in every package's `tsconfig.json` from the
start (`AI_MEMORY/CODING_STANDARDS.md`, TypeScript Rules), including
`shared/`, whose only real content is TypeScript interfaces.

## Alternatives Considered

### Plain JavaScript with JSDoc type comments

Editors can still offer type hints from JSDoc annotations without a
separate compile step, and it's a lighter-weight way to get some of
TypeScript's editor benefits. Rejected because JSDoc types are advisory —
nothing fails a build if a JSDoc-annotated shape is violated elsewhere in
the codebase, which defeats the specific purpose `shared/` exists for:
guaranteeing, not just documenting, that `frontend/`, `backend/`, and
`worker/` agree on a shape.

### Plain JavaScript, no type annotations at all

The fastest option to start writing in, with zero build-step ceremony.
Rejected directly on `AI_MEMORY/CODING_STANDARDS.md`'s own stated reasoning:
"retrofitting strict mode later is much more painful" than starting with
it. Untyped JavaScript would also mean `shared/`'s interfaces have no
compiler to enforce them at all, making the package a set of comments
rather than a contract.

## Consequences

`shared/` functions as a real contract, not documentation of intent — a
change to `Item`'s shape that isn't also updated everywhere it's consumed
fails at `npm run typecheck`, across every package, before it ever reaches
a running server or a real database. This is specifically valuable given
`.meta/CLAUDE_WORKFLOW.md`'s constraint that an AI assistant working on
this project has no memory between sessions: the compiler catches
shape mismatches a context-free session might otherwise introduce. It also
directly interacts with [ADR-0006's](0006-npm-workspaces.md) sibling
decision, Decision #9 in `AI_MEMORY/DECISIONS.md` (hand-written SQL
migrations, no ORM) — that decision's stated tradeoff is that database
types are kept in sync with the schema by hand, not generated. TypeScript's
strictness is what makes that manual-sync tradeoff survivable rather than
silently error-prone: a hand-maintained type that drifts from the real
schema still gets caught anywhere it's used inconsistently within the
TypeScript codebase, even though it can't catch drift from the database
itself.

## Tradeoffs

**Benefits:**
- `shared/` types are an enforced contract across all three consuming
  packages, not just documentation.
- Catches an entire class of bugs (wrong field name, wrong shape passed to
  a function) at compile time, before code ever runs.
- Makes solo, session-gapped maintenance safer — the compiler substitutes
  for context a developer (or an AI assistant) might not currently hold.
- Editor tooling (autocomplete, inline errors, safe rename/refactor) is
  substantially better with real types than with JSDoc or none.

**Drawbacks:**
- A build step (`tsc`) is required everywhere, including for small scripts
  that would run instantly as plain JavaScript.
- More upfront ceremony writing new code, and occasional friction fighting
  the type system for genuinely dynamic data (mitigated, not eliminated, by
  `AI_MEMORY/CODING_STANDARDS.md`'s "no `any` without a comment explaining
  why" rule rather than a blanket ban on escape hatches).
- Compile errors can be genuinely confusing for complex generic types,
  which costs debugging time a plain-JavaScript project wouldn't spend.

## Related ADRs

Depends on [ADR-0001](0001-use-monorepo.md) (`shared/`'s existence is the
main reason this decision matters as much as it does). Complements
[ADR-0003](0003-fastify-backend.md) (Fastify's runtime schema validation
and TypeScript's compile-time checks cover different failure points — see
ADR-0003's Related ADRs) and [ADR-0004](0004-nextjs-frontend.md) (Next.js
is used with TypeScript throughout, not JavaScript).

## References

`AI_MEMORY/CODING_STANDARDS.md` (TypeScript Rules: `strict: true` from day
one, no unexplained `any`). `AI_MEMORY/DATABASE_SCHEMA.md` for the entities
`shared/` types model. `AI_MEMORY/DECISIONS.md` Decision #9 (raw SQL
migrations, referenced above for the type-sync tradeoff it creates). TypeScript
documentation: https://www.typescriptlang.org/docs
