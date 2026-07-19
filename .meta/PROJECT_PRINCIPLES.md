# PROJECT_PRINCIPLES.md — Second Brain Engineering Philosophy

> This document outlives any single feature. If a recent decision seems to
> contradict something here, that's worth resolving explicitly (in
> `AI_MEMORY/DECISIONS.md`) rather than letting either one quietly stop being
> true — see `.meta/README.md`.

---

## Mission

Give one person a place to drop anything they encounter — an article, a
PDF, a voice note, a screenshot, a raw thought — and actually get value back
from it later, without spending time organizing it. Replace "save it and
hope you find it later" with "save it and actually use it."

## Vision

A personal knowledge base you can hold a real conversation with: one that
knows everything you've fed it, always shows where an answer came from, and
gets more useful the longer you use it — without you ever having to be its
librarian.

## Core Philosophy

*"Drop anything in. Never organize it. Just ask."* (PRD Section 6.) The loop
is **capture → understand → connect → converse → create**. The system does
the organizing — tagging, summarizing, embedding. The human just captures
and asks. Every principle below is in service of keeping that loop true; if
a proposed feature makes capture slower or makes organization the user's job
again, that's a reason to question it, not just a cost to accept.

## MVP First

Build the smallest version of the full loop that's genuinely usable weekly,
in the order the PRD roadmap (Section 16) lays out — Phase 0 (setup, DB,
basic CRUD) before Phase 1 (capture → pipeline → tagging → search → chat)
before anything in Phase 2/3 (browser extension, graph view, flashcards,
study-guide generation). PRD Section 17 names scope creep — building V2/V3
features before Phase 1 is solid — as an explicit, named risk. Treat a
request to jump ahead as a flag to raise, not a default to follow.

## API First

The backend is a real, independently-callable API (Fastify), documented in
`AI_MEMORY/API_SPEC.md` — not logic tangled into the frontend. The frontend
and the worker are both just callers of that same contract. This is what
makes Phase 2's browser extension and Phase 3's mobile share-sheet additions
rather than rewrites.

## Modular Architecture

Per `AI_MEMORY/ARCHITECTURE.md`: `frontend/` never talks to the database or
an LLM directly — always through the backend. `worker/` never serves HTTP —
it only consumes queue jobs. `backend/` never does queue/worker logic
inline. `shared/` is the only sanctioned coupling between packages, and it's
types only. Each package should be replaceable on its own without the others
needing to change, because at some point one of them will be.

## AI as an Assistant

The product's own AI features (tagging, summarizing, chat) exist to serve
the user's material, never to replace the user's judgment about it. Concrete
consequences: AI-suggested tags are always inline-editable, not
locked-in (PRD Section 15). Chat answers always cite the specific saved item
they're grounded in — an answer with no citation trail back to something the
user actually saved is a bug, not a feature (PRD Sections 6 and 17,
hallucination mitigation). When retrieval is wrong, the user can say so, and
that signal matters more than the AI's confidence.

## On-Demand AI

Processing (extraction, OCR, transcription, tagging, embedding) runs when
triggered by a real user action — a capture, a chat message — via the
background queue, never continuously or speculatively. This is a direct
cost control (PRD Section 17 names LLM/transcription API cost as a risk to
actively manage) and a UX requirement at the same time: captures must feel
instant regardless of how long processing actually takes
(`CODING_STANDARDS.md`, Performance Guidelines).

## Privacy First

Everything a user captures here is inherently personal — their notes,
their reading, their voice memos. Per PRD Section 18: private by default,
no public sharing in MVP, no sending content to a third-party provider that
trains on it without checking that provider's terms first, encryption at
rest where the host supports it, and a working "export everything" /
"delete everything" path from day one — not deferred because this is
currently a single-user project. Cheap to build early, expensive to
retrofit, so it isn't optional scope.

## Knowledge Graph Philosophy

Connections between items come from *meaning* — tags, embeddings, semantic
similarity, project grouping — not from a hand-built folder hierarchy.
PRD Section 15 is explicit: avoid deep folder nesting, lean on tags and
search. The graph is discovered by the system (AI tagging plus vector
similarity), not authored by the user one link at a time. If a feature
requires the user to manually file something into a structure to make it
findable later, that's working against this principle, not with it.

## Learning Focus

`BOOK/` exists because this project is also how its developer is learning
to build it — every step should leave them understanding *why* a choice was
made, not just receive working code. Prefer an implementation that's
explainable in a `BOOK/` chapter over one that's marginally more concise but
opaque. Where relevant, this project can double as material for the
developer's own study goals (per the PRD's open question about GATE CSE
integration) — but only ever as a secondary benefit of building the thing
well, never as a reason to distort the product's own scope.

## Performance

Not over-engineered for a scale that doesn't exist yet — this is a
single-user app, per Decision #6, and premature scaling work is its own
kind of scope creep. What *does* matter regardless of scale: processing
never blocks a request handler (Performance Guidelines,
`CODING_STANDARDS.md`), and cost is tracked and bounded per item (PRD
Section 17), because both directly affect whether daily use actually feels
good.

## Accessibility

A single-user MVP is not a reason to skip baseline accessibility — semantic
HTML, full keyboard navigation, sufficient color contrast. The same logic
PRD Section 18 applies to privacy and data export applies here: cheap to
build in from the start, expensive to retrofit later, so it's a day-one
default, not a later polish pass.

## Documentation

The four-part documentation system (`PRD/`, `AI_MEMORY/`, `BOOK/`, `.meta/`,
plus decision records currently living in `AI_MEMORY/DECISIONS.md`) is not
overhead layered on top of the real work — it *is* how this project stays
buildable by an AI assistant with no persistent memory of its own, session
to session. State, reasoning, and process are written down as they happen,
not reconstructed later from git log archaeology. See `.meta/README.md` for
which document is for what.

## Testing

Per `CODING_STANDARDS.md`: pragmatic, not exhaustive. Every backend endpoint
gets a happy-path and a failure-path test before it counts as done.
Processing-pipeline steps are testable in isolation with mocked AI calls —
the test suite should never require a live API key or a live database to
run. Prioritize the tests that catch something breaking *silently* (a
changed API contract, a data-integrity issue) over exhaustive UI coverage.

## Security

Secrets live only in environment variables, documented (without real
values) in `.env.example`, never committed. All user input is validated and
sanitized at the API boundary before it reaches the database or an LLM
(`CODING_STANDARDS.md`, Security Standards). The Supabase service-role key
specifically never reaches `frontend/` or anything shipped to a browser —
see `AI_MEMORY/ARCHITECTURE.md` Section 2 and the client in
`backend/src/db/supabase.ts`.

## Dependency Policy

Prefer the smaller, more boring dependency, and require a stated reason for
every new one (see `.meta/CLAUDE_WORKFLOW.md` Section 9). This project
already chose hand-written SQL migrations over an ORM specifically because,
at this scale, the ORM's benefits didn't outweigh its weight (Decision #9)
— that's the default posture for every future dependency choice, not a
one-off.

## Git Philosophy

One logical step, one commit, confirmed working in the developer's real
environment before it's considered safe to commit — see
`.meta/CLAUDE_WORKFLOW.md` Sections 2 and 11. History should read as a
sequence of steps that each made sense on their own, not as a reconstructed
narrative after the fact.

## Definition of Done

A step is done when: the code matches `CODING_STANDARDS.md`, it has the
tests `CODING_STANDARDS.md` requires for that kind of change, `AI_MEMORY/`
reflects the new reality, `BOOK/` has been updated if the step taught
something worth explaining, and the developer has confirmed — in their own
environment, with real terminal output — that it actually works. Typechecking
in a sandbox is necessary; it is not sufficient.

## Future Vision

Beyond the current MVP: a browser extension and native video ingestion
(Phase 2), mobile share-sheet capture and a graph/canvas view (Phase 3), and
eventually blended search across the user's personal archive and the live
web (Phase 4) — PRD Section 16. None of this is scope for current work; it
exists here so a future architectural choice can be checked against "does
this make the later phases harder," without pulling any of those phases
forward.

## Guiding Principles — choosing between multiple valid solutions

When more than one implementation would reasonably work, decide in this
order:

1. **Does it keep the core loop true?** (Core Philosophy, above.) An option
   that makes capture slower or reintroduces manual organization loses,
   even if it's technically cleaner.
2. **Is it the smaller, more reversible choice?** Prefer what's cheaper to
   undo later over what's marginally more "correct" now. This project is
   one developer with gaps between sessions — optionality is worth more
   here than it would be on a large team.
3. **Is it consistent with an existing decision?** Check
   `AI_MEMORY/DECISIONS.md` first. Don't quietly reverse a prior call;
   if it genuinely should be reversed, say so explicitly and log why.
4. **Is it the more boring option?** Between two technically valid choices,
   the one that's easier to explain in a `BOOK/` chapter and easier to
   re-understand cold in six months wins over the more clever one.
5. **If it's still genuinely ambiguous and consequential** (would be
   expensive to undo, or sets a precedent beyond the current step): ask the
   developer, once, with a concrete recommendation attached — don't default
   silently on something that matters this much. If it's ambiguous but
   *cheap to undo*, pick the most reasonable option, state the assumption,
   and proceed — see `.meta/CLAUDE_WORKFLOW.md`'s Golden Rule.
