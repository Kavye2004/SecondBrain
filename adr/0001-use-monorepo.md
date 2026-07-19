# ADR-0001: Use a Monorepo

## Status

Accepted

## Date

2026-07-18

## Context

Second Brain is built from four distinct packages: `frontend/` (the Next.js
web app), `backend/` (the Fastify API), `worker/` (BullMQ background
processing), and `shared/` (TypeScript types used by more than one of the
others — `Item`, `Embedding`, `Project`, `ChatSession`, `ChatMessage`, per
`AI_MEMORY/DATABASE_SCHEMA.md`). These four packages are developed by one
person, need to evolve together (a schema change in `shared/` typically
touches `backend/` and often `frontend/` in the same piece of work), and
have no independent release cadence — there is no scenario in this
project's roadmap (PRD Section 16) where `worker/` ships on a different
timeline than `backend/`. Before any code existed, this had to be settled:
one repository containing all four packages, or one repository per package.

## Problem

Should this project's four packages live in a single Git repository, or be
split into separate repositories per package (a "polyrepo")?

## Decision

Second Brain is a single monorepo. `frontend/`, `backend/`, `worker/`, and
`shared/` all live in one Git repository, linked together as npm workspaces
(the specific tooling choice is its own decision — see
[ADR-0006](0006-npm-workspaces.md)). One `git clone` gets the entire
project; one `npm install` at the root installs and links every package.

## Alternatives Considered

### Polyrepo (one Git repository per package)

Four separate repositories — e.g. `secondbrain-frontend`,
`secondbrain-backend`, `secondbrain-worker`, `secondbrain-shared` — each
with its own history, CI pipeline, and versioning. This is the standard
choice at organizations where different teams own different services and
need independent deploy schedules and access control. It was rejected here
because none of those conditions hold: there is one developer, one
deploy target per environment (not independently-versioned services calling
each other over a stable contract), and `shared/`'s types change in lockstep
with the packages that consume them. A polyrepo would mean `shared/` had to
be versioned and published (even privately) just for `backend/` to depend
on it, and every cross-package change (the common case, not the exception,
at this stage) would require coordinating a PR in two or three repositories
instead of one commit in one.

### Monorepo with a single flat `src/` (no package boundaries at all)

Considered implicitly and rejected before this ADR was written: putting
frontend, backend, and worker code all in one undifferentiated `src/`
tree, distinguished only by folder convention rather than real package
boundaries. This would have made the "frontend never talks to the database
directly" rule (`AI_MEMORY/ARCHITECTURE.md` Section 2) a matter of
discipline rather than something enforced by which packages can even import
which — see [ADR-0002](0002-api-first-architecture.md). A monorepo *with*
real package boundaries (this decision, combined with ADR-0002) gets the
single-repository convenience without giving up that enforcement.

## Consequences

A single commit can span `shared/`'s type definition, `backend/`'s route
that returns it, and `frontend/`'s component that renders it — the common
shape of real work on this project, made atomic instead of split across
repositories. `AI_MEMORY/`, `BOOK/`, `PRD/`, `.meta/`, and `adr/` all exist
exactly once, describing the whole project, rather than being duplicated or
fragmented per package. CI (once it exists) can run against the whole
system at once rather than needing cross-repo integration testing. The
tradeoff surfaces if this project ever splits into independently-deployed
services owned by different teams with different release cadences (not in
scope per the PRD roadmap) — that would be the trigger to revisit this
decision, not before.

## Tradeoffs

**Benefits:**
- Cross-package changes are a single commit/PR, not a coordinated set of
  them across repositories.
- `shared/` is importable directly, with no publish/version step.
- One clone, one install, one place to look for anything in the project.
- Documentation (`AI_MEMORY/`, `BOOK/`, `PRD/`, `.meta/`, `adr/`) exists
  once, for the whole system, instead of being split or duplicated.

**Drawbacks:**
- The repository grows large over time with no way to check out just one
  package's history in isolation.
- No independent versioning or access control per package — irrelevant at
  one developer, but a real cost if this project ever needed either.
- A broken `shared/` type can, in principle, break every package at once,
  since there's no version boundary between them — mitigated by
  [ADR-0005](0005-typescript-everywhere.md)'s compiler enforcement catching
  that at typecheck time rather than at runtime.

## Related ADRs

[ADR-0006](0006-npm-workspaces.md) is the specific tooling decision that
implements this one — this ADR decides *that* the project is a monorepo;
0006 decides *how* the packages inside it are linked. [ADR-0002](0002-api-first-architecture.md)
depends on this one — the package boundaries this ADR establishes are what
make the API-first rule enforceable at the import level, not just by
convention.

## References

`AI_MEMORY/ARCHITECTURE.md` Section 2 (folder structure) and
`AI_MEMORY/DECISIONS.md` Decision #8 (which combined this call with the
workspaces tooling choice into one entry — split here into ADR-0001 and
ADR-0006 for a fuller standalone treatment of each). `AI_MEMORY/DATABASE_SCHEMA.md`
for the shared entities that motivate a single `shared/` package.
