# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** August 6, 2026

**Note on this update:** This file was stale going into this step — it still described the database-migration step (July 19, 2026) and hadn't been updated for `POST`/`GET /items`, the `load-env.ts` fix, or the documentation audit that happened afterward, even though the developer's own status report confirms all three are done and validated on their machine. Flagging this per `.meta/CLAUDE_WORKFLOW.md` Section 4 rather than silently working around it — this rewrite catches this file up to that developer-confirmed state, then adds this step's authentication work on top.

---

## Current Milestone
Phase 0 — Project Setup (**nearly complete**). All four Phase 0 deliverables from PRD Section 16 ("Project setup, auth, DB schema, basic item CRUD") now have implementations: this step adds the last one, authentication. Pending the developer's local confirmation of this step's changes (typecheck/build/test + the manual auth flow) before Phase 0 is marked fully done.

## Current Feature
Authentication (Decision #12; full reasoning in `adr/0008-single-user-authentication.md`): Supabase Auth bearer tokens, verified server-side via `supabase.auth.getUser()`, no backend-owned login endpoint. `POST /items` and `GET /items` now require it; `item.user_id` is set on every insert and `GET /items` is scoped to it. New layers: `backend/src/db/auth.ts`, `backend/src/services/auth.ts`, `backend/src/plugins/auth.ts`, plus their tests. Sandbox-validated (typecheck, build, and 27/27 tests green in the AI's own sandbox copy of this repo) — **not yet confirmed on the developer's machine.** See this step's delivered response for exact commands and `TASK_CONTEXT.md` for full scope.

## Overall Progress
~90% of Phase 0 (stack decided; repo scaffolded; DB schema written and applied; `POST`/`GET /items` implemented and validated end-to-end against Supabase; authentication now implemented, sandbox-validated, pending local confirmation). Remaining before Phase 0 is fully closed out: the developer's local confirmation of this step, and the deliberately-deferred `item.user_id` database-level tightening (see `DATABASE_SCHEMA.md` → Migration History).

## Folder Structure
Confirmed in `ARCHITECTURE.md` Section 2 and now populated with real code, not just placeholders: `backend/src/{routes,services,db,plugins,config}/`, `shared/src/types/`, `database/migrations/`. `frontend/` and `worker/` remain scaffolded only — no real feature code yet in either.

## Architecture Overview
See `ARCHITECTURE.md`, especially Section 8 (Authentication Flow, filled in this step) and Section 10 (Design Patterns Used — repository pattern, also filled in this step). Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Scaffolded (Next.js + Tailwind + PWA manifest, placeholder page) — no real UI yet, no login UI |
| Backend | `GET /health` (unauthenticated by design), `POST`/`GET /items` (authenticated, layered routes → services → db), authentication (`db/auth.ts` → `services/auth.ts` → `plugins/auth.ts`) — all sandbox-tested this step; item CRUD previously confirmed end-to-end against real Supabase by the developer |
| AI pipeline (tagging/embedding/chat) | Not started (Phase 1) |
| Database | `item` table created and confirmed applied (`0001_create_item_table.sql`); `item.user_id` nullable at the DB level still, application-enforced only — see `DATABASE_SCHEMA.md` |
| Deployment | Not started (not needed until Phase 1+ — see `ARCHITECTURE.md` Section 9) |

## Completed Features
End-to-end and developer-confirmed before this step: `POST /items`, `GET /items` (against real Supabase). Fixed before this step: the `load-env.ts` npm-workspace cwd regression. This step, sandbox-validated but not yet developer-confirmed: authentication (Supabase Auth bearer tokens; both item routes now protected and user-scoped).

## Pending Features
Full MVP scope per PRD Section 7.1: capture (URL/file/text) → processing pipeline (extraction/OCR/transcription) → auto-tagging & summary → semantic search → chat with citations → basic browse UI. All of this is Phase 1+ and explicitly out of scope for this step — see `TASK_CONTEXT.md` → Scope Boundaries. Immediately next, once this step is confirmed locally: Phase 0 is done; Phase 1 planning begins.

## Current Bugs
None open. (Two were found and fixed in the database-migration step, July 19, 2026 — see `CHANGELOG.md` for that history; this file tracks current state, not history.)

## Known Limitations
- `item.user_id` is enforced at the application layer (every insert sets it from the verified auth token; every list query filters by it) but not yet at the database level — the column is still nullable, and a future migration to add `not null references auth.users(id)` is deliberately deferred. See `DATABASE_SCHEMA.md` → Migration History and → Known Limitations for the exact reasoning and the backfill needed for any pre-auth test rows.
- No login UI exists yet (Phase 1). Getting a token for manual testing requires either the Supabase dashboard or a direct call to Supabase's own token endpoint — see `API_SPEC.md` → Authentication.
- Single-user enforcement has two layers (Supabase dashboard sign-up toggle + optional `AUTH_ALLOWED_EMAIL`), but nothing in this codebase can confirm the dashboard-level control is actually set — that's a manual step for the developer, covered in this step's Manual Tests.

## Environment Variables
`.env.example` at the repo root — copy to `.env` and fill in real values. Required: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (not read by backend code — used by the developer directly against Supabase's own endpoints, and by the frontend eventually), `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`. New this step: `AUTH_ALLOWED_EMAIL` (optional, single-user allowlist — see `.env.example`'s comment). Removed this step: `SESSION_SECRET` — was a placeholder for a cookie-session approach that was never built; the chosen bearer-token approach (Decision #12) doesn't need it, and leaving it in `.env.example` would have been misleading about how auth actually works here. Reserved for later, not yet used by any code: `REDIS_URL` (BullMQ), `LLM_API_KEY`, `TRANSCRIPTION_API_KEY`.

## Installed Dependencies
No new dependency added for authentication — `@supabase/supabase-js` (already installed for item CRUD) covers token verification too, per Decision #12's reasoning. `frontend`: Next.js 16 + Tailwind v4. `backend`: Fastify 5, dotenv, `@supabase/supabase-js`. `worker`: BullMQ, ioredis, pino (installed, unused — no queues registered yet). All packages: TypeScript 5. Full list per-package in each `package.json`.

## Current Branch
`main` (repo is already initialized; confirm exact branch name locally with `git branch` since `.git` isn't part of the zip export used as a reference).

## Build Status
Sandbox-validated this step, in the AI's own copy of this repository (Node v22 in-sandbox vs. the developer's Node v26.5.0 — not expected to matter for this code, but noted for transparency): `npm run typecheck` (all 4 workspaces clean), `npm run build` (all 4 workspaces clean, including the pre-existing frontend/worker builds — untouched by this step), `npm run test` (27/27 passing). **None of this has been confirmed on the developer's actual machine yet** — see this step's delivered response for the exact commands to run.

## Last Successful Test
Sandbox only, this step: 27/27 backend tests (`backend/src/**/*.test.ts`) — `health.test.ts` (2, pre-existing, untouched), `routes/items.test.ts` (8, expanded from 6 for the new auth preHandler), `services/items.test.ts` (4, updated for the new `userId` parameter), `services/auth.test.ts` (9, new), `plugins/auth.test.ts` (4, new). Not yet reconfirmed on the developer's machine.

## Next Milestone
Confirm this step locally (see this step's delivered response). Once confirmed, Phase 0 (PRD Section 16: "Project setup, auth, DB schema, basic item CRUD") is complete. Next real milestone after that is Phase 1 planning — content ingestion pipeline, AI processing, semantic search, RAG chat — none of which starts until the developer explicitly kicks it off; see `.meta/CLAUDE_WORKFLOW.md` on staying within one step's scope at a time.

## Important Decisions
See `DECISIONS.md`, and `adr/` for the decisions substantial enough to have a full standalone record (including this step's `adr/0008-single-user-authentication.md`).

## Lessons Learned
- **August 6, 2026:** `AI_MEMORY/PROJECT_STATE.md`, `TASK_CONTEXT.md`, `HANDOVER.md`, and `CHANGELOG.md` had drifted out of sync with the actual repo state across at least two prior steps (item CRUD, the `load-env.ts` fix) — the code and tests for both existed and were developer-confirmed working, but these four files still described an earlier state. `CLAUDE_WORKFLOW.md` Section 5 puts confirming real state on the developer and Section 4 asks any session to surface inconsistencies it finds rather than silently work around them — this entry is that: a session should not assume these files are current just because they exist, and should reconcile them against what the developer actually reports at the start of a new step, the same way code-level inconsistencies get reconciled against the real repository.
