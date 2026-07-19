# .meta — Project Governance

This folder does not describe the *product*. It describes the *collaboration* —
the rules an AI assistant follows when it works on this repository, and the
philosophy those rules are built on. Nothing in here is application code, and
nothing in here is specific to any one feature or phase.

## Why this exists

Every response an AI assistant gives on this project changes something —
files, memory, documentation, or just the developer's mental model of where
things stand. Before this folder existed, the *rules* for how that should
happen (one step per response, never fabricate a test result, always report
what changed) lived only inside the current chat's instructions, repeated by
hand at the start of every session. That doesn't survive a new conversation,
a new AI assistant, or six months of gaps between sessions.

`.meta/` makes the process itself a durable, versioned part of the repo —
the same way `AI_MEMORY/` made project *state* durable instead of living only
in someone's head.

## How this differs from the other documentation folders

This repo has five kinds of documentation, and they answer five different
questions. Confusing them is the most common way project documentation rots.

| Folder | Answers | Changes | Written for |
|---|---|---|---|
| **PRD/** | *What* are we building, and why? | Rarely — a scope change is a big deal, logged deliberately | Anyone deciding what's in/out of scope |
| **AI_MEMORY/** | *Where are we right now*, and what's next? | Constantly — every implementation step updates it | An AI assistant (or human) picking up the project cold |
| **BOOK/** | *How* did we build this, and what does it teach? | Append-only — new chapters, old ones don't get rewritten | A human learning the project by reading it in order |
| **ADR** (decision records) | *Why* was a specific technical choice made, and what else was considered? | Append-only — one entry per real decision | Anyone asking "why does it work this way, not some other way?" |
| **.meta/** (this folder) | *How* should an AI assistant and the developer work together? | Rarely, deliberately — see "When to update," below | An AI assistant, before it does anything else |

A few notes on where the lines actually sit in this repo specifically:

- **AI_MEMORY vs. .meta:** `AI_MEMORY/` is the *content* of the project's
  current state (what's built, what's next, what broke). `.meta/` is the
  *process* by which that content gets produced and updated. `AI_MEMORY/`
  changes because the project moved forward; `.meta/` changes because the
  *way* the project moves forward changed.
- **BOOK vs. .meta:** `BOOK/` explains the project to a human learning it —
  it's narrative, chronological, and about *this specific codebase*.
  `.meta/` is a rulebook, not a story, and it's about the collaboration
  process, which would look the same even if the product underneath it were
  completely different.
- **ADR vs. AI_MEMORY/DECISIONS.md:** this project doesn't currently have a
  standalone `ADR/` folder — architecture decision records live inside
  `AI_MEMORY/DECISIONS.md` (see that file for the format: Decision, Reason,
  Alternatives Considered, Tradeoffs, Status). ADR is listed here as its own
  row because it's a distinct *category* of documentation — a decision
  record answers "why this, not that," which is a different question from
  "what's the state right now" (AI_MEMORY) or "how should we collaborate"
  (.meta), even though right now the same file happens to hold it.
- **PRD vs. everything else:** the PRD is the only document in this list
  that's about the *product* rather than the *project*. If a proposed change
  would alter what the PRD says the product does, that's a PRD conversation
  first — no other document, including this one, overrides it.

## Which document to read first

If you are an AI assistant starting a session on this repository:

1. **`.meta/CLAUDE_WORKFLOW.md`** — first, every session, before touching
   any file. It governs how to act on everything else below, including what
   you're allowed to claim about commands and test results.
2. **`AI_MEMORY/HANDOVER.md`** — then, to find out where the project
   actually stands right now and what the next step is.
3. **`.meta/PROJECT_PRINCIPLES.md`** — consult when a task has more than one
   reasonable implementation and you need a tiebreaker, or when a decision
   would set a precedent beyond the current step.
4. Everything else (`ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_SPEC.md`,
   `CODING_STANDARDS.md`, `DECISIONS.md`, the relevant `BOOK/` volume, the
   `PRD`) — as needed for the specific task at hand.

If you are the developer (or a new human contributor): start with the root
`README.md` for orientation, then `BOOK/` if you want the narrative, then
this folder if you want to understand how the AI collaboration is supposed
to work.

## When these documents should be updated

Rarely, and on purpose — that's what makes them governance rather than just
more state. Concretely:

- **Not** as a routine part of a normal feature/implementation step. An AI
  assistant should never rewrite its own governing rules as a side effect of
  unrelated work.
- **Only** when the developer explicitly asks for a change to how
  collaboration works, or when a real incident during the project exposes a
  gap these documents should have covered (e.g., a forbidden behavior that
  wasn't yet listed, an output section that turned out to be missing). Even
  then, the update is its own dedicated, reviewable step — same discipline
  as any other change: one step, one commit, documented in `CHANGELOG.md`.
- **PROJECT_PRINCIPLES.md** specifically should be treated as closer to a
  constitution than a changelog — it's meant to still make sense a year from
  now. If a principle is being contradicted by every recent decision, that's
  a sign either the principle or the recent decisions are wrong; resolve the
  conflict explicitly (log it in `AI_MEMORY/DECISIONS.md`) rather than
  letting the document quietly stop being true.
