# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 0 — Project Setup

**Current Feature:** Project initialization

**Objective:** Stack confirmed and repo scaffolded (`frontend/`, `backend/`, `worker/`, `shared/` as an npm-workspaces monorepo — Decision #8). Everything typechecks, backend tests pass, frontend builds cleanly. Remaining objective for this feature: connect the database, create the `Item` table via migration, and build a minimal working `POST /items` + `GET /items`.

**Files being modified:** None right now — awaiting confirmation the scaffold works locally before starting the database migration.

**Files that must NOT be modified:** N/A yet.

**Dependencies involved:** Installed and verified working: Next.js 16.2.10 + Tailwind (frontend), Fastify 5 + dotenv (backend), BullMQ + ioredis + pino (worker), TypeScript 5 (all). `@supabase/supabase-js` not yet added — will be added with the database-connection task.

**Current APIs:** None yet. First target: `POST /items` and `GET /items` (see `API_SPEC.md`).

**Database tables involved:** `Item` (first table to create — see `DATABASE_SCHEMA.md`).

**Expected Output:** A running repo where you can hit `POST /items` with raw text and `GET /items` to see it listed back, backed by a real Postgres table. No AI processing yet — that's the next task after this one.

**Known Issues:** None yet.

**Scope Boundaries:** MVP only, per PRD Section 7.1. Do not implement browser extension, video ingestion, projects, or canvas view yet — those are V2/V3.

**Definition of Done:**
- [x] Open questions in PRD Section 20 answered and logged in `DECISIONS.md` (July 18, 2026)
- [x] Repo scaffolded per `ARCHITECTURE.md` folder structure (July 18, 2026 — builds, typechecks, and tests all pass)
- [ ] Database connected, `Item` table created via migration
- [ ] `POST /items` (text only, no processing pipeline yet) and `GET /items` working end-to-end
- [ ] `PROJECT_STATE.md` updated to reflect Phase 0 completion
- [ ] STEPS.md / BOOK volume entry written for every step taken above
