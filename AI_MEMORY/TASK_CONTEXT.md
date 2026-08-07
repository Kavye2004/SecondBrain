# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 0 — Project Setup (PRD Section 16: "Project setup, auth, DB schema, basic item CRUD") — this is the last of the four.

**Current Feature:** Authentication — Supabase Auth bearer tokens, verified server-side, protecting `POST /items` and `GET /items`. Full design reasoning: `adr/0008-single-user-authentication.md`; log entry: `AI_MEMORY/DECISIONS.md` Decision #12.

**Objective:** Close out Phase 0 by requiring proof of identity on the two existing item routes and scoping `item.user_id` to the caller, per the single-user model already decided in Decision #6 and PRD Section 4. Deliberately narrow: no backend-owned login endpoint (the developer authenticates directly against Supabase — see Manual Tests below), no database-level `user_id` constraint change (deferred — see Known Issues), no Phase 1 work.

**Files changed:**
- New: `backend/src/db/auth.ts` (`AuthRepository` interface + real Supabase-backed `verifyToken`), `backend/src/services/auth.ts` (`extractBearerToken`, `authenticateRequest` — bearer parsing + the `AUTH_ALLOWED_EMAIL` single-user check), `backend/src/plugins/auth.ts` (`createAuthPreHandler` — the injectable Fastify preHandler routes register), `backend/src/services/auth.test.ts`, `backend/src/plugins/auth.test.ts`, `adr/0008-single-user-authentication.md`
- Modified: `backend/src/db/items.ts` (`NewItemRow` gains required `user_id`; `listItems` now takes and filters by `userId`), `backend/src/services/items.ts` (`createItem`/`listItems` now take a required `userId` parameter), `backend/src/routes/items.ts` (both routes register `preHandler: authenticate`, defaulting to the real one; handlers read `request.user.id`), `backend/src/routes/items.test.ts` (fake `authenticate` injected for handler-reaching tests; two new 401 tests using the real default), `backend/src/services/items.test.ts` (updated for the new `userId` parameter), `.env.example` (`AUTH_ALLOWED_EMAIL` added, stale `SESSION_SECRET` placeholder removed, `SUPABASE_ANON_KEY`/`SUPABASE_SERVICE_ROLE_KEY` comments updated), `adr/README.md` (index table), `AI_MEMORY/DECISIONS.md` (Decision #12), `AI_MEMORY/ARCHITECTURE.md` (Section 8 filled in, Section 10 filled in), `AI_MEMORY/API_SPEC.md` (Authentication section added; both item endpoints' Auth/Errors/Status Codes updated), `AI_MEMORY/DATABASE_SCHEMA.md` (Migration History + new Known Limitations), `AI_MEMORY/PROJECT_STATE.md`, `AI_MEMORY/CHANGELOG.md`, `BOOK/Volume_07_Authentication.md` (new), `BOOK/TABLE_OF_CONTENTS.md`

**Files that must NOT be modified:** `backend/src/db/supabase.ts`, `backend/src/db/verify-connection.ts`, `backend/src/routes/health.*`, `backend/src/index.ts`, `database/migrations/0001_create_item_table.sql` — all untouched this step. `index.ts` in particular needs no change: `routes/items.ts` wires its own default auth preHandler internally, so registration (`app.register(itemsRoute)`) is unchanged.

**Dependencies involved:** None added. Token verification uses `@supabase/supabase-js`'s existing `supabase.auth.getUser(token)` — already installed for item CRUD, no `jsonwebtoken`/`jose`/session library needed. See Decision #12 and the ADR's Alternatives Considered.

**Current APIs:** `GET /health` (unchanged, still unauthenticated by design). `POST /items` (now `201`/`400`/`401`/`500`). `GET /items` (now `200`/`401`/`500`).

**Database tables involved:** `item` — no migration change this step (the table itself is untouched). Behavior change without a schema change: every new row's `user_id` is now set from the verified token instead of left `null`, and `GET /items` filters by it. `auth.users` (Supabase-managed, not this project's own migration) is read via `supabase.auth.getUser()`, never written to by this codebase.

**Expected Output:** Once the developer runs the server with a real Supabase project and a valid token, `POST /items` / `GET /items` behave exactly as before but require `Authorization: Bearer <token>`; a missing or invalid token returns `401` with `{ "error": { "code": "UNAUTHORIZED", "message": "..." } }` before either route handler or the database is ever touched.

**Known Issues:**
- *Resolved this step:* the pre-existing `Item.user_id` typing inconsistency flagged in the item-CRUD step's `TASK_CONTEXT.md` (typed as required `string` in `shared/src/types/item.ts`, but nullable at the DB level) — the type was already correct for what the app now actually does; every insert sets a real `user_id`. Test fixtures across `services/items.test.ts` and `routes/items.test.ts` no longer need the `null as unknown as string` cast that file mentioned; they use a real fake UUID instead.
- *New, deliberately deferred, not a bug:* the database column `item.user_id` is still nullable — application-level enforcement (this step) is not the same as database-level enforcement. A follow-up migration to add `not null references auth.users(id)` is planned but intentionally not part of this step (see `DATABASE_SCHEMA.md` → Migration History for why: it needs a real `auth.users` row to reference, created as part of this step's own Manual Tests, plus a decision on backfilling any pre-auth rows). Flagging per `CLAUDE_WORKFLOW.md` Section 4.
- *New, flagged not fixed:* `AI_MEMORY/PROJECT_STATE.md`, this file, `HANDOVER.md`, and `CHANGELOG.md` had all drifted out of sync with the actual repo state across the item-CRUD and `load-env.ts`-fix steps before this one. Reconciled as part of this step's required `AI_MEMORY` updates (per the developer's own confirmed status report) rather than treated as out of scope — see `PROJECT_STATE.md`'s Lessons Learned for the fuller note.

**Scope Boundaries:** Backend authentication only. No login UI (Phase 1 frontend work), no backend-owned login/signup endpoint (see ADR's Alternatives Considered — the developer/frontend talks to Supabase directly), no `item.user_id` database-level constraint change (deferred, see above), no rate limiting or other cross-cutting concerns beyond auth itself, no changes to `GET /health`'s auth-free status, no Phase 1 work of any kind.

**Definition of Done:**
- [x] `backend/src/db/auth.ts` — `AuthRepository` interface + real Supabase implementation, typechecks, builds
- [x] `backend/src/services/auth.ts` — `extractBearerToken` + `authenticateRequest`, injectable repository, `AUTH_ALLOWED_EMAIL` single-user check
- [x] `backend/src/plugins/auth.ts` — `createAuthPreHandler`, injectable, `request.user` type augmentation
- [x] `backend/src/routes/items.ts` — both routes protected via `preHandler`, `user_id` threaded through to the service layer
- [x] `backend/src/services/items.ts` / `backend/src/db/items.ts` — `userId` required parameter, `listItems` scoped by it
- [x] Automated tests: 9 service-layer auth tests + 4 plugin-layer auth tests (all fake-repository/fake-request, no live Supabase) + 8 route-layer item tests (2 new 401 cases, 6 updated for auth) + 4 updated service-layer item tests — 27/27 passing in sandbox
- [x] Sandbox-validated: `npm run typecheck`, `npm run build`, `npm run test` all clean (all 4 workspaces)
- [x] `adr/0008-single-user-authentication.md` written and indexed in `adr/README.md`
- [x] `AI_MEMORY/` and `BOOK/` updated (this step's own required documentation)
- [ ] **User action required:** create the one Supabase Auth user, obtain a token, and confirm `POST /items` / `GET /items` actually enforce auth end-to-end against a real Supabase project — sandbox validation is not that confirmation. Exact commands in this step's delivered response.
- [ ] Once confirmed: mark this feature done in `PROJECT_STATE.md`; Phase 0 is then complete. Decide, as a separate future step, whether/when to write the deferred `item.user_id` NOT NULL/FK migration.
