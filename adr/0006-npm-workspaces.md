# ADR-0006: npm Workspaces for the Monorepo

## Status

Accepted

## Date

2026-07-18

## Context

[ADR-0001](0001-use-monorepo.md) decided *that* this project is a single
repository containing `frontend/`, `backend/`, `worker/`, and `shared/`.
That decision on its own doesn't specify how those four packages actually
get linked — how `backend/` imports `shared/`'s types without `shared/`
being published to a registry, how a single install command sets up all
four, and whether any additional build-orchestration tooling sits on top.
This project is one developer, four small packages, and (at the time of
this decision) no CI pipeline yet — the tooling choice needed to match that
scale, not the scale of a team managing dozens of interdependent services.

## Problem

What tooling links the monorepo's packages together — native npm
workspaces, pnpm workspaces, or a higher-level orchestrator like Turborepo
or Nx?

## Decision

Native npm workspaces (npm ≥7), with no additional orchestration layer on
top. The root `package.json` declares `frontend/`, `backend/`, `worker/`,
and `shared/` as workspaces; `shared/` is imported elsewhere as
`@second-brain/shared` with no publish step required.

## Alternatives Considered

### pnpm workspaces

Faster installs and stricter dependency isolation than npm — pnpm's
symlinked node_modules structure prevents a package from accidentally
importing a dependency it never declared (a class of bug npm's flatter
hoisting allows). This was a real, close alternative. It was set aside
rather than strongly rejected: at four small packages, npm's install speed
is not yet a noticeable problem, and adding pnpm means asking anyone
working on this project (including a fresh AI assistant session reading
setup instructions cold) to have a second package manager installed and to
remember to use it consistently instead of plain `npm`. Worth reconsidering
if install times or an accidental-undeclared-dependency bug actually show
up in practice.

### Turborepo

Adds task caching and parallelized, dependency-graph-aware task running
(e.g., only rebuild `backend/` if `backend/` or something it depends on
actually changed) on top of a workspace tool. This solves a build-time
problem — slow, redundant `typecheck`/`build`/`test` runs across many
packages — that this project does not have yet at four small packages and
one developer running commands locally, not in a CI matrix. It was rejected
for now on the same reasoning `AI_MEMORY/DECISIONS.md` Decision #8 already
gave: this is solving a caching/parallelization problem the project doesn't
have, in exchange for another tool to configure and keep updated.

### Nx

More powerful than Turborepo — workspace generators, a visual dependency
graph, enforced module boundaries — but also the heaviest and most
opinionated option considered, with its own plugin ecosystem and
conventions to learn. Rejected for the same scale-mismatch reason as
Turborepo, more so: Nx's generator/boundary-enforcement features solve
problems that matter at many-package, many-contributor scale, and this
project's four packages and one developer don't need that machinery yet.

### Lerna

Historically the standard tool for multi-package repos, but its core
version-management and publishing features are aimed at multi-package
*libraries* published to a registry — not this project's shape, where
`shared/` is consumed internally and never published. Largely superseded
in the broader ecosystem by native workspace support (npm/pnpm/Yarn) plus,
where needed, Turborepo/Nx specifically for the task-orchestration piece —
Lerna alone would have added a dependency without solving a problem npm
workspaces don't already solve for this project's actual shape.

## Consequences

One `npm install` at the repository root installs and links all four
packages; `shared/`'s TypeScript interfaces are importable from `backend/`
and `frontend/` immediately, with no publish step, no version bump, and no
registry (public or private) involved. Every workspace's scripts
(`typecheck`, `build`, `test`) can be run individually
(`--workspace=backend`) or across all of them (`--workspaces`) with npm's
own CLI, which is already a required tool for this project and therefore
adds no new dependency. The absence of an orchestration layer means every
`typecheck`/`build`/`test` run does full, uncached work across whichever
packages it targets — acceptable today, and the concrete, named trigger for
revisiting this decision is if that stops being true (npm install or CI
build times becoming genuinely slow, per `AI_MEMORY/DECISIONS.md` Decision
#8).

## Tradeoffs

**Benefits:**
- Zero additional tooling beyond npm itself, which every contributor
  (human or AI assistant) already needs to run Node at all.
- `shared/` is importable with no publish/version step.
- One install command links and installs every package.
- Nothing new to configure, upgrade, or explain in project setup docs.

**Drawbacks:**
- No build caching — `typecheck`/`build`/`test` redo full work every run,
  even for packages that didn't change.
- npm's install performance and dependency deduplication are weaker than
  pnpm's, and its hoisting is looser than pnpm's stricter isolation (a
  package could in principle import an undeclared dependency that happens
  to be hoisted to the top level).
- No dependency-graph-aware task running — "only test what changed" isn't
  available without adding a tool this decision explicitly deferred.

## Related ADRs

Directly implements [ADR-0001](0001-use-monorepo.md). Formalizes and
expands `AI_MEMORY/DECISIONS.md` Decision #8, which combined this tooling
choice and the broader monorepo-vs-polyrepo call into a single entry —
this ADR (together with ADR-0001) is the fuller standalone treatment of
that same decision, split into its strategic half (ADR-0001) and its
tactical half (this one).

## References

`AI_MEMORY/DECISIONS.md` Decision #8. `AI_MEMORY/ARCHITECTURE.md` Section 2
(folder structure). npm workspaces documentation:
https://docs.npmjs.com/cli/v7/using-npm/workspaces
