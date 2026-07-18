# HANDOVER.md — Second Brain

> If a future conversation starts with zero chat history, this file (plus PROJECT_STATE.md, ARCHITECTURE.md, TASK_CONTEXT.md, DECISIONS.md) should be enough to pick up exactly where things left off. Overwrite this at the end of every session.

---

**Current milestone:** Phase 0 — Project Setup (in progress — decisions confirmed, repo scaffolded, database not yet connected)

**Current feature:** Project initialization

**Current architecture:** Confirmed and built — see `ARCHITECTURE.md`. `frontend/` (Next.js), `backend/` (Fastify, `/health` route working), `worker/` (BullMQ deps installed, no real queues yet), `shared/` (TypeScript types for all 5 entities from `DATABASE_SCHEMA.md`) all exist as a linked npm-workspaces monorepo, install cleanly, typecheck, and build.

**Files modified recently:** Full repo scaffold created (July 18, 2026): root `package.json`/`tsconfig.base.json`/`.env.example`/`.gitignore`, `frontend/*`, `backend/*`, `worker/*`, `shared/*`, `database/README.md`, `tests/README.md`. Memory files updated: `DECISIONS.md` (#8 added), `TASK_CONTEXT.md`, `PROJECT_STATE.md`, `CHANGELOG.md`, `BOOK/Volume-01-Foundation.md`.

**Current TODO:**
1. ~~Answer PRD Section 20 open questions → log answers in `DECISIONS.md`~~ ✅ Done July 18, 2026 — see Decisions #1–#7.
2. ~~Scaffold repo per `ARCHITECTURE.md`~~ ✅ Done July 18, 2026 — see Decision #8, builds/typechecks/tests all pass.
3. Set up database, create `Item` table (needs a real Supabase project — user must create one and provide credentials)
4. Build `POST /items` + `GET /items` (text-only, no AI pipeline yet)
5. Continue `BOOK/Volume-01-Foundation.md` documenting every step above

**Known Bugs:** None currently — two were caught and fixed during scaffolding (see below), not shipped.

**Next exact step:** Create a Supabase project, get `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY`/`DATABASE_URL`, write the first migration (`pgvector` extension + `Item` table per `DATABASE_SCHEMA.md`), and wire `@supabase/supabase-js` into `backend/`.

**Commands to run:** See the Developer Checklist in the response that delivered this scaffold. Short version: unzip into the repo root, `npm install`, `npm run dev:frontend` / `npm run dev:backend` in separate terminals.

**Current branch:** `main` (assumed default — the working zip export doesn't carry `.git` metadata, so confirm the exact branch name locally with `git branch`; the repository itself is already initialized, per project kickoff).

**Current dependencies:** Installed and verified — see `TASK_CONTEXT.md` for the full list. `npm install` at the repo root installs all four workspaces.

**Things NOT to change:** The PRD (`PRD/second-brain-app-PRD.md`) is the source of truth for scope — don't add V2/V3 features into Phase 1 without updating the PRD first and logging why in `DECISIONS.md`.

**Warnings:** Don't build any automated scraping against Instagram/TikTok/YouTube — PRD Section 17 flags this as a Terms-of-Service risk. Capture stays user-initiated (paste URL, upload file, share-sheet/extension).

**Latest successful build:** July 18, 2026 — `npm run build --workspace=frontend` (Next.js production build, Turbopack) succeeded; `npm run typecheck --workspaces` succeeded across all four packages.

**Latest successful test:** July 18, 2026 — `backend/src/routes/health.test.ts` (2 tests: happy path + 404 shape), both passing. Also manually smoke-tested `GET /health` and an unknown route against a running server.

**Latest database schema:** N/A — see `DATABASE_SCHEMA.md` for the draft, not-yet-migrated schema. This is the next task.

**Current environment variables:** Documented in `.env.example` at the repo root — none have real values yet (no Supabase project created).

**Current AI pipeline:** Not built. Planned: extraction → LLM tagging/summary → embedding (see PRD Section 10).

**Remaining roadmap:** Full PRD Sections 7.1–7.3 (MVP → V2 → V3).
