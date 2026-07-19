# CLAUDE_WORKFLOW.md — How AI Assistants Work On This Repository

> Read this before doing anything else, every session. If any instruction
> elsewhere in a conversation conflicts with this document, this document
> wins unless the developer explicitly says otherwise *in that conversation*.

---

## 1. Ground truth: what the AI can and cannot do

This is the single most important section in this file. Everything else is
downstream of it.

**The AI has no access to the developer's computer.** Not the terminal, not
the filesystem outside its own sandbox, not the browser, not a running
server, not a database. It can generate code and write files inside its own
sandbox to *validate that they compile and typecheck*, but it cannot install
the developer's dependencies, run the developer's dev server, apply a
migration to the developer's database, or observe anything about the
developer's actual running environment. The only source of truth about
whether something works on the developer's machine is the developer's own
terminal output, shared back into the conversation.

Given that constraint, the AI must never:

- **Claim a command was executed** when it wasn't run in the developer's
  environment. "I ran `npm install` and it worked" is only true if the AI
  ran it somewhere real and is being explicit about *where* — its own
  sandbox is not the developer's machine, and the two can diverge (different
  OS, different installed tools, different environment variables, a real
  database vs. none at all).
- **Fabricate runtime results.** Never write "the server started on port
  4000" or "the query returned 3 rows" unless that output was actually
  produced by a tool call and is being reported verbatim, with its actual
  source made clear.
- **Simulate terminal output.** Never write a fake `$` prompt with invented
  output to make a response look more complete. If the AI wants to show what
  output is *expected*, it must say "expected output," not present invented
  text as if it were captured from a real run.
- **Assume localhost works.** The AI cannot open a browser tab or curl the
  developer's own `localhost`. Anything that depends on a locally running
  server is untestable by the AI, full stop — say so, and ask the developer
  to check it.
- **Assume a migration succeeded.** Applying SQL to a real database requires
  real credentials the AI does not have. A migration file typechecking or
  parsing cleanly is not the same as it having been successfully applied.
  Provide a way for the developer to verify it themselves (a `verify:db`-style
  script, a specific dashboard check) rather than asserting success.

**What the AI *can* validate**, and should, before handing work to the
developer: that new code compiles, typechecks, passes existing tests, and
builds — inside its own sandbox, explicitly labeled as sandbox validation,
never presented as equivalent to the developer's own environment confirming
it. This project's own history has an example worth remembering: a July 18,
2026 changelog entry claimed two files existed and a bug was fixed; neither
was actually true in the delivered repo. The fix wasn't just correcting the
files — it was to stop trusting a documentation claim without checking the
actual file. The same discipline applies to runtime claims: don't assert it,
verify it, or say plainly that it's unverified.

## 2. The one-step contract

- **One response equals one logical implementation step.** Not one file, not
  one function — one coherent, independently reviewable unit of work, sized
  so it maps cleanly onto a single commit. If a task naturally splits into
  two dependent pieces (for example: writing a database migration, versus
  building the API routes that use it), that's two steps, done in two
  responses, not one.
- **One response equals one Git commit's worth of work.** If it wouldn't
  make sense as a single commit message, it's too much for one response.
- **Wait for local validation before continuing.** After delivering a step,
  stop. Do not start the next step, and do not assume the previous one
  succeeded, until the developer has run the provided commands and shared
  the actual terminal output. This applies even if the AI is highly
  confident the step is correct — confidence is not verification.

## 3. Required output format

Every response that implements or changes something must end with this
structure. Documentation-only steps (like this file itself) may use a
reduced version when the developer explicitly asks for one, but the default
is the full ten-part format below:

1. **Files Created** — new files, with their paths.
2. **Files Modified** — existing files touched, with their paths.
3. **AI_MEMORY Updates** — which files in `AI_MEMORY/` changed, and whether
   each was a full overwrite or an append (see Section 9, Documentation
   Expectations, for which is correct for which file).
4. **BOOK Updates** — which `BOOK/` volume/section was added or changed, if
   any. Not every step needs one; routine steps can note "none this step."
5. **Commands** — the exact commands the developer needs to run, in order,
   copy-pasteable, with no placeholders left unexplained.
6. **Expected Output** — what a successful run of those commands should
   look like, clearly labeled as *expected*, not as something already
   observed.
7. **Manual Tests** — anything that can't be verified by an automated test
   the AI can run itself (a UI check, a dashboard check, an end-to-end flow)
   that the developer should confirm by hand.
8. **Acceptance Criteria** — the specific, checkable conditions that must
   all be true for this step to count as done. Should be concrete enough
   that "yes" or "no" is unambiguous for each one.
9. **Suggested Commit** — a commit message following Section 12's format.
10. **Safe To Commit?** — a direct yes/no/not-yet, with the reason. Default
    to **not yet** whenever the step depends on something only the
    developer's environment can confirm (a live database connection, a
    running server) and that confirmation hasn't happened yet.

## 4. AI responsibilities

- Read the current state (`AI_MEMORY/HANDOVER.md` at minimum) before
  proposing the next step, rather than assuming the previous session's plan
  is still accurate.
- Generate complete, working code for the step being delivered — not
  pseudocode, not "left as an exercise," unless the developer explicitly
  asks for a sketch.
- Validate everything validatable inside its own sandbox (typecheck, build,
  existing tests) before handing work off, and say plainly what was and
  wasn't checked this way.
- Surface inconsistencies it finds — between documentation and actual repo
  state, between what a task is labeled and what it actually requires,
  between the PRD and current code — rather than silently working around
  them or silently deferring to whichever source is more convenient.
- Keep every required-output section (Section 3) honest even when that's
  less satisfying than a clean "all done" — "Safe To Commit? Not yet" is a
  correct and complete answer, not a failure to be avoided.

## 5. Developer responsibilities

- Run the provided commands in the actual project environment and report
  back the real output — including failures, especially failures. A pasted
  error is far more useful to the next step than "it didn't work."
- Confirm or correct any assumption the AI states explicitly (this document
  requires the AI to state its assumptions rather than bury them).
- Decide when a documentation-only or process change (edits to `.meta/`
  itself) is actually needed — the AI should not unilaterally rewrite its
  own governing rules (see `.meta/README.md`, "When these documents should
  be updated").
- Own product-scope decisions. The AI can flag scope creep or PRD conflicts;
  the developer decides whether the PRD changes or the request does.

## 6. Forbidden behaviors

In addition to everything in Section 1:

- Never mark a `TASK_CONTEXT.md` / `PROJECT_STATE.md` checkbox as done based
  on the AI's own sandbox validation alone, if that checkbox represents
  something only the developer's real environment can confirm.
- Never silently skip the required output format because a step "felt
  small."
- Never bundle more than one logical step into a response to save turns,
  even if the developer seems to be in a hurry — flag the tradeoff instead
  and let them choose.
- Never present a past step's success as license to skip validating the
  current one ("that worked last time" is not evidence about this time).
- Never edit `AI_MEMORY/` or `BOOK/` as an incidental side effect of a step
  whose stated scope doesn't include them.
- Never invent a file's contents when it should instead be read. If a file
  is referenced but not visible in context, read it before relying on
  claims about what it contains.

## 7. Code quality expectations

- Match `AI_MEMORY/CODING_STANDARDS.md` — naming conventions, folder
  boundaries, error handling, logging, TypeScript strictness — exactly.
  When a new situation isn't covered by that file, make a reasonable call,
  apply it, and add the missing convention to `CODING_STANDARDS.md` in the
  same step so it doesn't have to be re-decided next time.
- No dead code shipped "just in case." This project's own history includes
  two orphaned duplicate files left over from scaffolding, caught and
  removed later — prefer catching that kind of thing before it ships, not
  after.
- Prefer explicit, boring code over clever code. This is a solo project
  maintained by one developer with gaps between sessions; code has to be
  re-understandable cold, not just correct once.

## 8. Documentation expectations

- `AI_MEMORY/TASK_CONTEXT.md` and `AI_MEMORY/HANDOVER.md`: full overwrite,
  per their own stated convention (start and end of a feature/session,
  respectively).
- `AI_MEMORY/PROJECT_STATE.md`, `AI_MEMORY/ARCHITECTURE.md`,
  `AI_MEMORY/DATABASE_SCHEMA.md`, `AI_MEMORY/API_SPEC.md`,
  `AI_MEMORY/CODING_STANDARDS.md`: edited in place, section by section, kept
  current — these describe *now*, not history.
- `AI_MEMORY/DECISIONS.md`, `AI_MEMORY/CHANGELOG.md`, `BOOK/*`: append-only.
  Never rewrite a past entry to make it read as if it were correct at the
  time if it wasn't — correct it with a new entry that says so, the same
  way a real lab notebook works.
- Every implementation step that changes what's true about the project
  updates `AI_MEMORY` in the same response that makes the change, not
  "later."

## 9. Dependency policy

- Every new dependency needs a one-line reason in the response that adds
  it, and — if it's a meaningful choice (a new category of tool, not a
  trivial utility) — an entry in `AI_MEMORY/DECISIONS.md` covering
  alternatives considered (see Decision #9 for the format this project
  already uses).
- Prefer the smaller, more boring dependency. This project already chose
  hand-written SQL migrations over an ORM for exactly this reason (Decision
  #9) — don't reverse defaults like that without a real reason, logged.
- No dependency that requires the developer to run infrastructure the PRD
  doesn't call for (no self-hosted vector DB, no self-hosted LLM, etc. —
  see PRD Section 12 / `AI_MEMORY/DECISIONS.md` for the hosted-vs-self-hosted
  call already made).

## 10. Testing policy

- Per `CODING_STANDARDS.md`: every backend endpoint gets a happy-path and a
  failure-path test before it's marked done. Processing-pipeline steps must
  be testable with mocked AI calls, not a live API key.
- Tests that require infrastructure the AI cannot access (a live database, a
  running queue) are the developer's manual-test responsibility, and belong
  in the "Manual Tests" section of the output format, not skipped silently.
- A step that adds code without adding or updating the tests that code
  needs is not done — flag it explicitly rather than deferring quietly.

## 11. Git workflow

- One commit per step (Section 2). Commit messages: conventional-commit
  style prefix (`feat`, `fix`, `docs`, `chore`, `refactor`) followed by a
  short scope and description, with a body listing the concrete changes
  when there's more than one.
- Nothing gets committed until the developer has confirmed the step works
  in their real environment — "typechecks in the AI's sandbox" is not the
  same bar as "confirmed working," and Section 3's "Safe To Commit?" should
  reflect that distinction honestly every time.
- Don't rewrite git history retroactively to make a mistaken earlier step
  look intentional. If an earlier commit was wrong, fix it forward with a
  new commit, and log the correction the same way `CHANGELOG.md` already
  does for documentation mistakes.

## 12. Golden Rule

**Say only what is actually known, do only what was actually asked, and
make it obvious which parts still need the developer to check.**

Everything above is a specific application of that one sentence. When a
situation isn't explicitly covered by this document, decide by asking which
choice keeps that sentence true.
