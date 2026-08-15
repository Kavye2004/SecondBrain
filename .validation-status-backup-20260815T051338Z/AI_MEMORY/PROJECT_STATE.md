# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** August 12, 2026

---

## Current Milestone
**Capture pipeline foundation confirmed complete** by the developer at the start of this session (real Supabase + Redis, an item's `status` observed flipping `"processing"` → `"ready"`, worker logs confirmed). This session is Phase 1's **second** step: the first real `PIPELINE_STAGES` entry — an LLM-based summary + tagging stage (PRD Section 8.2, FR-11(a)/(b)). Full reasoning: `adr/0010-llm-provider-for-tagging-and-summarization.md`; log entry: `DECISIONS.md` Decision #14.

## Current Feature
LLM summary & tagging pipeline stage. `worker/src/jobs/stages/generate-summary-and-tags.ts` is now the sole entry in `PIPELINE_STAGES` (`worker/src/jobs/process-item.ts`): for every item with `extracted_text` and no `summary` yet, it calls the Anthropic Messages API (`worker/src/llm/client.ts`, direct HTTP, no SDK) and writes the result's `summary` and `tags` back to the row (`worker/src/db/items.ts`'s new `updateItemContent`) before the item's `status` flips to `"ready"`. Deliberately **not** implemented: title generation (not requested by FR-11) and category/project suggestion (FR-11(c) — no `project` table exists yet, Phase 2). Also fixed this session: a latent bug in `worker/package.json` and `backend/package.json`'s `test` script — an unquoted glob (`src/**/*.test.ts`) was being expanded by the shell itself (non-recursively) rather than passed through to Node's own recursive glob, silently skipping any test file nested more than one directory deep. Sandbox-validated (typecheck, build, and 50/50 tests green — 30 backend, 20 worker — in the AI's own sandbox copy of this repo) — **not yet confirmed on the developer's machine.** See this step's delivered response for exact commands.

## Overall Progress
**Phase 0: 100%, confirmed complete.** Phase 1: capture pipeline foundation confirmed complete; this session adds the first real processing stage. Remaining Phase 1 work per PRD Section 7.1: URL/file capture (currently text-only), the remaining processing stages (extraction, OCR, transcription, embedding), semantic search, and RAG chat with citations.

## Folder Structure
Confirmed in `ARCHITECTURE.md` Section 2, now including this session's additions: `worker/src/llm/` (AI provider integration) and `worker/src/jobs/{types.ts,stages/}` (the `Stage` type, split out to avoid a circular import, and one file per pipeline stage). `frontend/` remains scaffolded only — no real feature code yet.

## Architecture Overview
See `ARCHITECTURE.md`, especially Section 6 (AI Pipeline, its first concrete entry filled in this session) and Section 7 (Queue System, updated for the `stages` parameter). Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Scaffolded (Next.js + Tailwind + PWA manifest, placeholder page) — no real UI yet, no login UI |
| Backend | `GET /health` (unauthenticated), `POST`/`GET /items` (authenticated, layered, enqueues processing) — unchanged this session |
| Worker | Item lifecycle (`processing` → `ready`/`failed`) confirmed working end-to-end against real Supabase + Redis at this session's start. **This session:** first real pipeline stage added (LLM summary + tags). Extraction/OCR/transcription/embedding are still Phase 1 future steps |
| AI pipeline (tagging/embedding/chat) | **Tagging & summarization: implemented this session** (FR-11(a)/(b) only — see Current Feature). Embedding and chat: not started |
| Database | `item` table confirmed applied; no schema change this session — `summary`/`tags` columns already existed, now actually written to. `item.user_id` still nullable at the DB level (deliberately deferred, see `DATABASE_SCHEMA.md`) |
| Deployment | Not started (not needed until Phase 1+ — see `ARCHITECTURE.md` Section 9) |

## Completed Features
**Phase 0, developer-confirmed complete:** monorepo, governance/ADRs/AI_MEMORY/BOOK, Supabase integration, authentication, item CRUD, layered backend architecture, tests, documentation. **Capture pipeline foundation, developer-confirmed complete** at this session's start (real Supabase + Redis, `status` observed flipping to `"ready"`). **This session, sandbox-validated but not yet developer-confirmed:** the LLM summary & tagging pipeline stage described above.

## Pending Features
Everything Phase 1 still needs per PRD Section 7.1, none of it built yet: URL/file capture (extraction, OCR, transcription depending on source type), vector embedding + semantic search, RAG chat with citations, item list/grid UI, title generation, category/project suggestion (FR-11(c) — blocked on the Phase 2 `project` table). See `TASK_CONTEXT.md` → Scope Boundaries for what was deliberately excluded from this specific step.

## Current Bugs
None open. One found and fixed this session (not a new bug introduced — a latent one, exposed the moment a test file was added three directories deep): see Current Feature, above, and Lessons Learned, below.

## Known Limitations
- **No reconciliation sweep for stuck items.** If a `process-item` job is lost entirely (Redis restart without persistence, worker crash before BullMQ's stalled-job detection), the item is left at `status: "processing"` forever with nothing currently checking for it. `item_status_idx` exists and is the natural index for a future periodic sweep — not built yet. See `DATABASE_SCHEMA.md` → Known Limitations and `adr/0009-capture-pipeline-job-architecture.md` → Consequences.
- **No chunking for long `extracted_text`.** The summary/tagging stage truncates input to 12,000 characters before sending it to the LLM — a genuinely long captured text gets a summary based only on its first ~12,000 characters. See `DATABASE_SCHEMA.md` → Known Limitations and `adr/0010-llm-provider-for-tagging-and-summarization.md` → Tradeoffs.
- **Enqueue failures are invisible to the client.** If a job fails to enqueue after a successful item insert, `POST /items` still returns `201` (per PRD Section 9 — never lose the raw captured item) and the failure is only logged server-side. There is currently no way for a caller to detect this happened short of noticing the item never leaves `"processing"`.
- `item.user_id` is application-enforced but not yet database-enforced (nullable column) — unchanged from the authentication step; see `DATABASE_SCHEMA.md` → Migration History. No login UI exists yet (Phase 1 frontend work) — see `API_SPEC.md` → Authentication for how to get a token manually.

## Environment Variables
`.env.example` at the repo root. New this session: `LLM_API_KEY` is now actually used (was previously reserved/unused) by `worker/`'s new LLM client. New, optional: `LLM_MODEL` (defaults to `claude-haiku-4-5-20251001` if unset). No other env vars changed — `REDIS_URL`, `SUPABASE_*`, `AUTH_ALLOWED_EMAIL`, `DATABASE_URL`, `PORT` unchanged. Still reserved, not yet used: `TRANSCRIPTION_API_KEY`.

## Installed Dependencies
None added this session — the new LLM client calls the Anthropic API directly via Node's built-in global `fetch` rather than the `@anthropic-ai/sdk` package, deliberately (see `adr/0010-llm-provider-for-tagging-and-summarization.md` → Alternatives Considered). Full list per-package in each `package.json`.

## Current Branch
`main` (confirm exact branch name locally with `git branch`).

## Build Status
Sandbox-validated this session, in the AI's own copy of this repository: `npm run typecheck` (all 4 workspaces clean), `npm run build` (all 4 workspaces clean), `npm run test` (50/50 passing — 30 backend, 20 worker, both credential-free — confirmed by running with no `LLM_API_KEY`/`SUPABASE_*`/`REDIS_URL` set anywhere in the sandbox). **None of this has been confirmed on the developer's actual machine yet** — see this session's delivered response for the exact commands to run. Node v22 in-sandbox vs. the developer's actual Node version — not expected to matter for this code.

## Last Successful Test
Sandbox only, this session: 50/50 total. Backend (30, unchanged from last session). Worker (20, up from 3): `jobs/process-item.test.ts` (7, up from 3 — added stage-ordering and stage-throws-marks-failed tests, and every existing test now passes an explicit `stages` argument), `jobs/stages/generate-summary-and-tags.test.ts` (7, new), `llm/client.test.ts` (9, new — all against the pure `parseSummaryAndTagsResponse` function, no network mocking). Not yet reconfirmed on the developer's machine.

## Next Milestone
Confirm this session locally (see delivered response — including a manual end-to-end run with a real `LLM_API_KEY` set, since this is the first stage that makes a real, billed external API call; the sandbox test suite is credential-free by design and does not exercise the real Anthropic call). Once confirmed, the next Phase 1 step is choosing among the remaining pipeline work — URL/file capture (extraction, FR-1/FR-7), or moving on to embedding/semantic search once more source types exist — per `.meta/CLAUDE_WORKFLOW.md`'s one-step-at-a-time discipline. Not started, not planned in detail yet, deliberately left for its own future step.

## Important Decisions
See `DECISIONS.md`, and `adr/` for the decisions substantial enough to have a full standalone record (including this session's `adr/0010-llm-provider-for-tagging-and-summarization.md`).

## Lessons Learned
**The test script bug (this session):** `"test": "node --import tsx --test src/**/*.test.ts"` in `package.json` looks like it delegates globbing to Node's test runner, but npm scripts run through a shell (`sh -c "..."`) — and an *unquoted* glob is expanded by that shell before Node ever sees it. Most shells' `**` (without `shopt -s globstar` in bash, and dash/POSIX `sh` never supports it at all) behaves identically to a single `*`, matching exactly one path segment. `src/*/*.test.ts`-equivalent behavior happened to match every existing test file (all were exactly two levels deep: `src/<dir>/<file>.test.ts`), so this was invisible until a test file landed three levels deep (`src/jobs/stages/generate-summary-and-tags.test.ts`) — at which point `npm test` would have silently run zero tests for that file while still exiting `0`, a false green. Fixed by quoting the glob (`--test 'src/**/*.test.ts'`) so Node's own test runner receives and expands the raw pattern itself, which does support recursive `**`. Verified directly: the same command run unquoted silently drops the nested file; quoted, it finds it. General lesson for future sessions: an npm script that *looks* like "the tool handles the glob" needs the glob quoted, or the shell handles it first, silently, with different (and often narrower) semantics.
