# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** July 18, 2026

---

## Current Milestone
Phase 0 — Project Setup (in progress — stack confirmed, repo scaffolded and verified; database connection is next)

## Current Feature
Repo scaffolding complete: `frontend/`, `backend/`, `worker/`, `shared/` exist as a working npm-workspaces monorepo (Decision #8). Frontend builds cleanly, backend passes its tests and typechecks, worker runs without error. Next: connect Supabase and create the `Item` table.

## Overall Progress
15% (stack decided, repo scaffolded and verified working; no database, no real endpoints yet)

## Folder Structure
Confirmed in `ARCHITECTURE.md` Section 2. Top-level service folders (`backend/`, `frontend/`, `worker/`, `database/`, `shared/`, `tests/`, `scripts/`, `assets/`) already exist as empty placeholders on disk — not yet populated with real code/config.

## Architecture Overview
See `ARCHITECTURE.md`. Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Not started |
| Backend | Not started |
| AI pipeline (tagging/embedding/chat) | Not started |
| Database | Not started |
| Deployment | Not started |

## Completed Features
None.

## Pending Features
Full MVP scope per PRD Section 7.1: capture (URL/file/text) → processing pipeline (extraction/OCR/transcription) → auto-tagging & summary → semantic search → chat with citations → basic browse UI.

## Current Bugs
None (nothing built yet).

## Known Limitations
None yet.

## Environment Variables
Stack confirmed; exact `.env.example` to be created during repo scaffolding. Expected at minimum:
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (backend/worker only, never exposed to frontend)
- `DATABASE_URL` (direct Postgres connection for migrations)
- `REDIS_URL` (BullMQ)
- `LLM_API_KEY` (Claude/GPT — provider TBD when the AI pipeline task starts)
- `TRANSCRIPTION_API_KEY` (Whisper)
- `SESSION_SECRET`

## Installed Dependencies
None yet.

## Current Branch
`main` (assumed default branch — repo is already initialized; exact branch name not visible from the working zip export since it excludes `.git`, confirm locally)

## Build Status
N/A — repo not created

## Last Successful Test
N/A

## Next Milestone
Complete Phase 0: repo scaffolding, auth, DB schema, basic item CRUD (see `TASK_CONTEXT.md`).

## Important Decisions
See `DECISIONS.md`.

## Lessons Learned
None yet — this section grows as the project does.
