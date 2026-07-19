# ADR-0007: Documentation-Driven Development

## Status

Accepted

## Date

2026-07-19

## Context

Second Brain is built by one developer in active collaboration with an AI
assistant, and that assistant retains no memory of any previous
conversation once it ends (`.meta/CLAUDE_WORKFLOW.md`, Section 1). For a
typical solo project, a developer's own memory — what was decided last
week, why a workaround exists, what the plan for tomorrow was — carries a
huge amount of context that never needs to be written down explicitly. That
mechanism doesn't exist here: every session's context has to be
reconstructed entirely from what's actually written in the repository, or
it's simply gone. This was true from the project's first real session and
only grew more consequential as more structure (multiple packages, a
database schema, a growing decision history) accumulated for a fresh
session to reconstruct.

## Problem

How should this project preserve the state, reasoning, and process
knowledge that a normal solo project would otherwise keep only in its
developer's head — in a way an AI assistant with no memory between sessions
can reliably reconstruct?

## Decision

Maintain a structured, multi-layered documentation system as a first-class
part of the project, updated as part of the same step that changes what it
describes — not written up separately or after the fact:

- **`PRD/`** — what the product is and why, changed rarely and deliberately.
- **`AI_MEMORY/`** — the current state of the project, updated on essentially
  every step (`PROJECT_STATE.md`, `TASK_CONTEXT.md`, `HANDOVER.md`,
  `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_SPEC.md`,
  `CODING_STANDARDS.md`), plus a chronological log
  (`DECISIONS.md`, `CHANGELOG.md`).
- **`BOOK/`** — an append-only narrative record of how the project was built
  and what each step taught, written for a human reader learning the
  project by reading it in order.
- **`.meta/`** — the collaboration process itself: how an AI assistant and
  the developer work together, what's forbidden, what output format every
  step must produce.
- **`adr/`** (this folder) — full, standalone records for the decisions
  substantial enough to deserve one, beyond `DECISIONS.md`'s chronological
  log entry.

`.meta/CLAUDE_WORKFLOW.md` requires every implementation step to update the
relevant layer(s) in the same response that makes the underlying change,
not as a follow-up.

## Alternatives Considered

### Commit messages and code comments alone

The default approach for most software projects, and sufficient when a
human maintainer holds context in their own head between commits and only
needs commit messages as a searchable index into that memory. Rejected
here specifically because that background memory doesn't exist for an AI
assistant working across sessions — a commit log is a record of *what*
changed, rarely a complete record of *why*, and reconstructing project
state from git archaeology every session would be slow, error-prone, and
get worse as the history grows rather than better.

### A single flat notes file

One `NOTES.md` covering state, history, decisions, and process together.
Simpler to maintain than five separate systems, and genuinely adequate at
very small scale. Rejected as this project grew past that scale: state,
narrative, decision records, and collaboration rules answer different
questions for different readers (see `.meta/README.md`'s comparison table)
and a single file trying to be all of them becomes exactly what
`.meta/README.md` was written to prevent — an undifferentiated document
that's hard to update accurately and hard to read selectively.

### An external tool (wiki, Notion, Confluence)

Keeps documentation editing friction low and supports richer formatting
than markdown. Rejected because it breaks the property this project
otherwise has of "one `git clone` gets you everything a session needs" — an
external tool is a separate system to authenticate to, separate from the
code it describes, and prone to silently drifting out of sync with the
repository in a way that in-repo markdown, versioned alongside the code it
describes, structurally resists.

## Consequences

Any session — an AI assistant with zero prior context, or the developer
returning after a long gap — can reconstruct full project state, the
reasoning behind past decisions, and the rules of collaboration from the
repository alone, without relying on anyone's memory. Decisions are
traceable to their actual reasoning rather than needing to be inferred from
what the code happens to do. The five-layer split keeps each document
answerable to a single question, which is what keeps any one of them
readable as the project grows, rather than converging back into one
sprawling file. The real, ongoing cost is that every implementation step
takes longer than it would without a documentation obligation attached —
and the discipline is genuinely fragile: this project's own history already
has a concrete example of it slipping (a July 18, 2026 changelog entry
claiming two files existed when they didn't — see
`.meta/CLAUDE_WORKFLOW.md`, Section 1) which is direct evidence for why the
discipline matters, not a reason to relax it. Going forward, this ADR is
the methodology every future ADR, principle, and workflow rule sits inside
of — a decision to change how documentation itself works (a different
structure, a different update discipline) is a decision about how *every
future decision gets recorded*, and should become a new ADR that formally
supersedes this one rather than a silent drift away from it.

## Tradeoffs

**Benefits:**
- Full project context is reconstructable from the repository alone, with
  no dependency on any one person's or session's memory.
- Decisions are traceable to their reasoning, not just their outcome.
- Each layer answers one kind of question, keeping individual documents
  readable as the project grows instead of merging into one large file.
- The discipline is self-correcting when it slips — see the July 18
  changelog example above, caught and fixed rather than left to compound.

**Drawbacks:**
- Real, ongoing time cost: every step is slower than the same step without
  a documentation update attached.
- The system depends on the discipline actually being followed every time;
  when it isn't, the result isn't neutral — it's documentation actively
  claiming things that aren't true, which is worse than no documentation at
  the specific moments it happens.
- Five layers is more to navigate than one file, for a reader who genuinely
  only needs a quick answer — mitigated, not eliminated, by
  `.meta/README.md`'s guidance on which document to read first.

## Related ADRs

Underlies all of the above — [ADR-0001](0001-use-monorepo.md) through
[ADR-0006](0006-npm-workspaces.md) are all examples of decisions recorded
under the methodology this ADR describes. No ADR depends on this one
technically; it is a decision about process, not architecture, included in
this folder because it meets `adr/README.md`'s own criteria for warranting
a full record.

## References

`.meta/README.md` (the comparison table this ADR's layer list summarizes)
and `.meta/CLAUDE_WORKFLOW.md` (Section 1's ground-truth constraints, and
the July 18 changelog incident cited above). `AI_MEMORY/CHANGELOG.md` (July
19, 2026 entry, where that incident and its fix are logged in full).
`AI_MEMORY/DECISIONS.md` — the chronological log this documentation system
is built around.
