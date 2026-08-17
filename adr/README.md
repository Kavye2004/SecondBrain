# Architecture Decision Records (ADR)

This folder is the permanent, detailed record of *why* this project's
significant technical decisions were made — one file per decision, written
to still make sense to someone with zero context, years from now.

## What an ADR is

An Architecture Decision Record captures a single consequential technical
decision at the moment it was made: the situation that forced a choice, the
options that were actually on the table, which one was picked, and what
that choice costs and buys going forward. It is not a design doc (it doesn't
describe how something works in detail) and it is not a changelog entry (it
doesn't describe what changed in a given step) — it answers exactly one
question: **why does this project work this way, and not some other way?**

Each ADR is a point-in-time snapshot. It is never edited to reflect later
information — if circumstances change, a *new* ADR supersedes it (see
"Lifecycle," below), and the old one stays exactly as it was, misjudgments
and all. That's what makes the record trustworthy: a reader never has to
wonder whether an ADR has been quietly rewritten to look smarter in
hindsight.

## Why ADRs exist on this project specifically

This project is built in collaboration with an AI assistant that has no
memory between sessions. Every session has to reconstruct not just *what*
the architecture is (`AI_MEMORY/ARCHITECTURE.md` covers that) but *why* it
is that way — and "why" is exactly the information that's cheapest to lose
and most expensive to reconstruct later. `AI_MEMORY/DECISIONS.md` already
logs every decision as a short, chronological entry the moment it's made —
that log is not going away, and it remains the first place a new decision
gets written down. `adr/` exists alongside it for decisions substantial
enough to deserve a full standalone record: complete context, every
alternative that was genuinely considered, and the concrete consequences —
not just a paragraph, a whole document a future reader can evaluate on its
own.

Put simply: `DECISIONS.md` is the lab notebook — fast, append-only,
chronological. `adr/` is the published paper for the decisions that turned
out to matter enough to write up properly. See `.meta/README.md` for how
this fits alongside `AI_MEMORY/`, `BOOK/`, and `PRD/` more broadly.

## When a new ADR should be written

Write one when a decision meets at least one of these:

- It would be **expensive or disruptive to reverse** later (a framework,
  the database, the monorepo structure, the language).
- It **forecloses or unlocks** other options — future work depends on this
  choice having gone one way rather than another.
- It's a decision **someone will reasonably ask "why?" about**, months or
  years from now, without the context that was obvious at the time.
- It **overrides an obvious/default choice** — if the non-obvious option
  was picked, the reasoning needs to survive, or a future contributor will
  likely "fix" it back to the obvious option without knowing why it wasn't
  chosen.

Don't write one for decisions that are easily reversed, narrowly scoped, or
already well covered by a `DECISIONS.md` entry that doesn't need more depth
than a paragraph. When in doubt, a short `DECISIONS.md` entry is the safe
default; it can always graduate into a full ADR later if it turns out to
matter more than it seemed to at the time.

## Lifecycle

Every ADR has exactly one status at any given time, recorded at the top of
the file:

- **Proposed** — a decision under active consideration, not yet acted on.
  Used when the reasoning is worth writing down *before* committing, e.g.
  to get feedback. Most ADRs in this project skip this stage and start at
  Accepted, because they document a decision already made and implemented
  (see "Writing style," below) — Proposed exists for the cases that don't.
- **Accepted** — the decision is in effect and reflected in the current
  codebase. This is the default status for a new ADR on this project.
- **Superseded by ADR-NNNN** — a later decision has formally replaced this
  one. The superseded ADR is left completely unedited except for this status
  line and a link forward; the new ADR must link back with "Supersedes
  ADR-NNNN" in its own Related ADRs section. Both stay in the folder
  permanently.
- **Deprecated** — the decision is no longer recommended or relevant (e.g.
  a tool it depended on was discontinued), but there isn't necessarily one
  specific ADR that replaces it. If there is a direct replacement, use
  Superseded instead — Deprecated is for the case where the old decision
  simply no longer applies.

Numbers and files are **never deleted**, in any status. The historical
record is the entire point.

## Numbering rules

- Sequential, starting at `0001`, four digits, zero-padded.
- A number is assigned once and **never reused**, even if that ADR is later
  superseded or deprecated.
- Filename format: `NNNN-kebab-case-title.md`, where the title matches the
  ADR's `# ADR-NNNN: Title` heading (e.g. `0003-fastify-backend.md` ↔
  `# ADR-0003: Fastify as the Backend Framework`).
- The next number to use is always "highest existing number + 1" — check
  the index table below before creating a new one.

## Writing style

- **Write for a reader with zero context**, not for the author's own memory
  a week later. Spell out acronyms and internal shorthand on first use.
- **Past tense for decisions already made** ("Fastify was chosen because…"),
  since most ADRs here document a decision already implemented, not a
  proposal. Present/future tense is reserved for `Proposed`-status ADRs
  describing a decision not yet made.
- **Alternatives get a real hearing.** An alternative that's just named with
  no explanation of why it lost isn't a real alternatives section — say
  specifically what it would have cost or lost versus the option chosen.
- **No unexplained placeholders.** If a section genuinely doesn't apply,
  say so explicitly ("No related ADRs at time of writing") rather than
  leaving it blank or writing "TBD."
- **Cross-reference, don't duplicate.** Link to `AI_MEMORY/ARCHITECTURE.md`,
  `AI_MEMORY/DECISIONS.md`, `AI_MEMORY/CODING_STANDARDS.md`, or the PRD for
  detail that already lives there; an ADR explains the *decision*, not
  every downstream detail of the system it produced.
- Use `adr/TEMPLATE.md` for every new ADR — copy it, don't start from a
  blank file, so the section set stays consistent across the whole folder.

## Index

| # | Title | Status |
|---|---|---|
| [0001](0001-use-monorepo.md) | Use a Monorepo | Accepted |
| [0002](0002-api-first-architecture.md) | API-First Architecture | Accepted |
| [0003](0003-fastify-backend.md) | Fastify as the Backend Framework | Accepted |
| [0004](0004-nextjs-frontend.md) | Next.js as the Frontend Framework | Accepted |
| [0005](0005-typescript-everywhere.md) | TypeScript Everywhere | Accepted |
| [0006](0006-npm-workspaces.md) | npm Workspaces for the Monorepo | Accepted |
| [0007](0007-documentation-driven-development.md) | Documentation-Driven Development | Accepted |
| [0008](0008-single-user-authentication.md) | Single-User Authentication via Supabase Auth | Accepted |
| [0009](0009-capture-pipeline-job-architecture.md) | Capture Pipeline Job Architecture | Accepted |
| [0010](0010-llm-provider-for-tagging-and-summarization.md) | LLM Provider and Integration Approach for Item Tagging & Summarization | Accepted |
| [0011](0011-readability-extraction-for-article-capture.md) | Readability-Based Extraction for Article (URL) Capture | Accepted |
