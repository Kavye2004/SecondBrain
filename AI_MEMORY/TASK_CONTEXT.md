# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 0 — Project Setup (PRD Section 16: "Project setup, auth, DB schema, basic item CRUD")

**Current Feature:** Database connection & first migration

**Objective:** Turn the confirmed Supabase decision (#4) into a real, queryable `item` table, and wire a backend client to it. Concretely: write migration `0001_create_item_table.sql` (pgvector + pgcrypto extensions, `item` table per `DATABASE_SCHEMA.md`), add a service-role Supabase client at `backend/src/db/supabase.ts`, and a `verify:db` script to confirm the connection + table exist. This is a prerequisite for the next feature (`POST /items` / `GET /items`), not that feature itself — kept separate so each is its own reviewable step.

**Files being modified:**
- New: `database/migrations/0001_create_item_table.sql`, `backend/src/db/supabase.ts`, `backend/src/db/verify-connection.ts`, `.env.example` (root)
- Modified: `backend/package.json` (added `@supabase/supabase-js` + `verify:db` script), `.gitignore` (bug fix — see below), `database/README.md`
- Deleted: `backend/index.ts`, `shared/project.ts` — orphaned duplicates of `backend/src/index.ts` and `shared/src/types/project.ts` left over from scaffolding, unreferenced by anything, removed as hygiene

**Files that must NOT be modified:** `backend/src/index.ts` and `backend/src/routes/health.*` — untouched this step, still the only wired-up route; item routes come in the *next* feature.

**Dependencies involved:** Added `@supabase/supabase-js` (backend). Everything else unchanged from the scaffold.

**Current APIs:** Still just `GET /health`. `POST /items` / `GET /items` are the next feature, not this one.

**Database tables involved:** `item` — migration written this step. **Not yet applied to any real Supabase project** — that's a manual step the user performs (Supabase project creation can't be automated from here).

**Expected Output:** `npm run verify:db --workspace=backend` reports the `item` table exists once the user has (1) created a Supabase project, (2) filled in `.env`, and (3) applied the migration.

**Known Issues:** None. Two pre-existing doc/repo inconsistencies were caught and fixed this step (see `CHANGELOG.md`): `.gitignore`'s `.env.*` pattern was also excluding the tracked `.env.example` template (despite an earlier changelog entry claiming this was already fixed — it wasn't, in the delivered files), and `.env.example` didn't actually exist despite being referenced by `HANDOVER.md`.

**Scope Boundaries:** MVP only, per PRD Section 7.1/16. This step is schema + connection only — no item routes, no auth, no RLS policies yet.

**Definition of Done:**
- [x] Migration `0001_create_item_table.sql` written (pgvector + pgcrypto extensions, `item` table, indexes)
- [x] `backend/src/db/supabase.ts` service-role client written, typechecks, builds
- [x] `verify:db` script written and confirmed to fail gracefully (clear error, not a raw crash) with no `.env` present
- [ ] **User action required:** Supabase project created, `.env` filled in, migration applied, `npm run verify:db --workspace=backend` run and confirmed passing — awaiting terminal output
- [ ] Once confirmed: mark this feature done in `PROJECT_STATE.md`, move to next feature (`POST /items` + `GET /items`)
