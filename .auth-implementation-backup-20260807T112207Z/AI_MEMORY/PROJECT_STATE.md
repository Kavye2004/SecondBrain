# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** July 19, 2026

---

## Current Milestone
Phase 0 — Project Setup (in progress — repo scaffolded and verified; database migration written this step, pending the user to create a Supabase project and apply it)

## Current Feature
Database connection & first migration: `database/migrations/0001_create_item_table.sql` written (pgvector + pgcrypto extensions, `item` table), `backend/src/db/supabase.ts` service-role client added, `verify:db` script added. All typecheck/build/test clean locally. **Not yet applied to a real database** — awaiting the user to create a Supabase project, fill in `.env`, run the migration, and confirm `npm run verify:db --workspace=backend` passes. See `TASK_CONTEXT.md`.

## Overall Progress
~22% (stack decided, repo scaffolded and verified working, DB schema + migration written and locally validated; nothing yet applied to a real database, no API endpoints beyond `/health`)

## Folder Structure
Confirmed in `ARCHITECTURE.md` Section 2. Top-level service folders (`backend/`, `frontend/`, `worker/`, `database/`, `shared/`, `tests/`, `scripts/`, `assets/`) already exist as empty placeholders on disk — not yet populated with real code/config.

## Architecture Overview
See `ARCHITECTURE.md`. Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Scaffolded (Next.js + Tailwind + PWA manifest, placeholder page) — no real UI yet |
| Backend | Scaffolded (Fastify, `GET /health` working, tested) — no item routes yet |
| AI pipeline (tagging/embedding/chat) | Not started |
| Database | Schema drafted, first migration written (`0001_create_item_table.sql`) — not yet applied to a real Supabase project |
| Deployment | Not started (not needed until Phase 1+ — see `ARCHITECTURE.md` Section 9) |

## Completed Features
None end-to-end yet. Foundational pieces done: repo scaffold (builds/typechecks/tests pass), first DB migration written.

## Pending Features
Full MVP scope per PRD Section 7.1: capture (URL/file/text) → processing pipeline (extraction/OCR/transcription) → auto-tagging & summary → semantic search → chat with citations → basic browse UI. Immediately next: apply the DB migration, then `POST /items` + `GET /items`.

## Current Bugs
None open. Two bugs were found and fixed this session (July 19, 2026), both via real local validation:
- **Doc/repo inconsistency** (found during sandbox prep, before the user ran anything): `.gitignore` was still excluding the tracked `.env.example` template despite a prior changelog entry claiming that was fixed, and `.env.example` itself didn't actually exist in the delivered repo. See `CHANGELOG.md` "July 19, 2026 (database connection & first migration)" entry.
- **`verify:db` couldn't find `.env`** (found by the user running the actual commands on their machine — the first real bug this project's real terminal output has caught): `backend/src/db/verify-connection.ts` used `import "dotenv/config"`, which resolves `.env` relative to `process.cwd()`. `npm run verify:db --workspace=backend` runs with `backend/` as the cwd (npm workspaces behavior), so it silently looked for `backend/.env` — which doesn't exist — instead of the real root `.env`. Fixed by resolving the root `.env` path explicitly from the script's own file location (`import.meta.url`) instead of relying on cwd. See `CHANGELOG.md` "July 19, 2026 (fix: verify:db couldn't find root .env)" entry.

## Known Limitations
No auth/RLS yet — `item.user_id` is nullable and unenforced (fine for a single local developer, per Decision #6; must be tightened before this is ever exposed beyond localhost).

## Environment Variables
`.env.example` now exists at the repo root (created this step — see `CHANGELOG.md`). Copy it to `.env` and fill in real values. Currently required for the database step: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (backend/worker only, never exposed to frontend), `DATABASE_URL`. Reserved for later, not yet used by any code: `REDIS_URL` (BullMQ), `LLM_API_KEY`, `TRANSCRIPTION_API_KEY`, `SESSION_SECRET`.

## Installed Dependencies
`frontend`: Next.js 16 + Tailwind v4. `backend`: Fastify 5, dotenv, `@supabase/supabase-js` (added this step). `worker`: BullMQ, ioredis, pino (installed, unused — no queues registered yet). All packages: TypeScript 5. Full list per-package in each `package.json`.

## Current Branch
`main` (repo is already initialized; confirm exact branch name locally with `git branch` since `.git` isn't part of the zip export used as a reference).

## Build Status
Confirmed on the user's actual machine, July 19, 2026: `npm run typecheck --workspaces` (all 4 packages clean), `npm run build --workspace=backend` (clean). This is the first real (non-sandbox) confirmation of this session's additions. `npm run verify:db --workspace=backend` failed on the same run — real bug found (see Known Limitations) and fixed same-day; the fix has been sandbox-validated (including reproducing the exact `--workspace` cwd behavior and confirming it now reaches a real network call instead of the credential error) but **not yet re-confirmed on the user's machine**.

## Last Successful Test
July 19, 2026 — `backend/src/routes/health.test.ts`, 2/2 passing, confirmed on the user's actual machine (previously only sandbox-confirmed). `verify:db` is a manual script, not an automated test, so it isn't part of this count — see Build Status for its separate status.

## Next Milestone
Finish Phase 0 (PRD Section 16: "Project setup, auth, DB schema, basic item CRUD"): apply this step's migration, then build `POST /items` + `GET /items`. See `TASK_CONTEXT.md`.

## Important Decisions
See `DECISIONS.md`.

## Lessons Learned
- **July 19, 2026:** A prior changelog entry claimed `.env.example` was created and a `.gitignore` bug was fixed — neither was actually true in the delivered files. Don't trust a changelog/handover claim about a file's existence or content without checking the file itself; verify against the actual repo state, not the documentation describing it.
- **July 19, 2026:** `npm run <script> --workspace=<pkg>` runs with that *workspace's* directory as `process.cwd()`, not the repo root — any code that resolves a path relative to `process.cwd()` (like `dotenv/config`'s default `.env` lookup) will silently look in the wrong place. Resolve such paths from the file's own location (`import.meta.url` in ESM) instead of trusting cwd. Relatedly: in ES modules, static `import` statements are hoisted and always evaluate before other top-level code in the importing file, in the order they're written — a module that reads `process.env` at import time must be imported *after* whatever loads `.env` has actually run, which in practice means a dynamic `import()` if the loading itself isn't also done via a static import's side effect.
