# ADR-NNNN: Title

> Copy this file to `NNNN-kebab-case-title.md` (next available number, see
> `adr/README.md`'s index) and fill in every section. Remove this blockquote
> before committing. Don't leave a section blank — if it genuinely doesn't
> apply, say so explicitly rather than omitting it.

## Status

One of: Proposed / Accepted / Superseded by [ADR-NNNN](NNNN-title.md) /
Deprecated. See `adr/README.md` → Lifecycle for what each means.

## Date

YYYY-MM-DD — the date this decision was made (or proposed, if status is
Proposed), not the date the file happened to be written if those differ.

## Context

What situation made this decision necessary? Describe the forces at play —
technical constraints, project constraints (team size, timeline, existing
skills), product requirements — with enough detail that a reader who wasn't
there can understand why this wasn't a trivial or obvious call. Link to the
relevant PRD section, `AI_MEMORY/ARCHITECTURE.md` section, or
`AI_MEMORY/DECISIONS.md` entry if one already exists.

## Problem

State the specific question this ADR answers, as a single, crisp
sentence or two. If Context is the "why does this matter," Problem is the
"what exactly are we deciding." (E.g.: "Which HTTP framework should the
Node.js backend use?")

## Decision

State what was decided, plainly and definitively — no hedging. One or two
paragraphs. This is the section a skimming reader should be able to read in
isolation and understand the outcome.

## Alternatives Considered

Every option that was genuinely on the table, each with its own
sub-heading. For each one: what it would have offered, and specifically why
it lost to the option in **Decision**. An alternative listed with no reason
it wasn't chosen isn't a complete entry.

### Alternative A
...

### Alternative B
...

## Consequences

What does this decision make easier, harder, or possible that wasn't
before? Include downstream/future implications — what later work now
depends on this, what it forecloses, what it sets up. Cover both the
decision's positive ripple effects and any new obligations it creates
(e.g., "this now needs to be kept in sync with X").

## Tradeoffs

The direct ledger: what was gained, and what was explicitly given up to get
it. Not the same as Consequences — this is the benefit-vs-cost comparison
of the chosen option against the road not taken, stated honestly even where
the drawback is real and ongoing, not just a hypothetical.

**Benefits:**
- ...

**Drawbacks:**
- ...

## Related ADRs

Other ADRs this one depends on, is depended on by, or should be read
alongside. Use "Supersedes ADR-NNNN" / "Superseded by ADR-NNNN" here when
applicable. Write "None at time of writing" if there genuinely are none yet.

## References

Links to internal docs (`AI_MEMORY/...`, `PRD/...`, `.meta/...`) and, where
relevant, external documentation for the technology involved. Write "None"
if there's nothing beyond what's already linked above.
