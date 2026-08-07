# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 0 — Project Setup (PRD Section 16: "Project setup, auth, DB schema, basic item CRUD")

**Current Feature:** Basic item CRUD — `POST /items` + `GET /items` (text-only, no AI pipeline)

**Objective:** Close out Phase 0 by turning the confirmed, connected `item` table into two real, working endpoints: create a text item and list items. Per `shared/src/types/item.ts`'s own documented scope, this is deliberately narrow — `source_type` is restricted to `"text"` only; URL/file capture and the extraction pipeline are Phase 1 work (PRD Section 7.1), not this step's job.

**Files changed:**
- New: `backend/src/db/items.ts` (data-access layer — `ItemsRepository` interface + the real Supabase-backed implementation), `backend/src/services/items.ts` (business logic — `createItem`/`listItems`, injectable repository), `backend/src/routes/items.ts` (Fastify routes, JSON-schema body validation, injectable service deps), `backend/src/services/items.test.ts`, `backend/src/routes/items.test.ts`
- Modified: `backend/src/index.ts` (registers `itemsRoute` alongside `healthRoute`)

**Files that must NOT be modified:** `backend/src/db/supabase.ts`, `backend/src/db/verify-connection.ts`, `backend/src/routes/health.*` — all untouched this step; the new code only imports `supabase.ts` dynamically at call time (see `db/items.ts` for why), it doesn't change it.

**Dependencies involved:** None added. Validation uses Fastify's built-in JSON Schema (`schema.body` on the route) rather than a new library (zod/joi) — see `CODING_STANDARDS.md` and Decision #11.

**Current APIs:** `GET /health` (unchanged), `POST /items` (new, 201/400/500), `GET /items` (new, 200/500).

**Database tables involved:** `item` — no schema change. Text items are inserted with `source_type: "text"`, the submitted text stored in `extracted_text` (there's no separate raw-text column; for plain text there's nothing to "extract"), `title: null`, and `status` left at the migration's own default (`'processing'`) rather than set explicitly — see `PROJECT_STATE.md` → Known Limitations for why that's expected, not a bug, at this stage.

**Expected Output:** Once the developer runs the server against their real Supabase project, `POST /items` with `{"source_type":"text","text":"..."}` returns `201` with the inserted row; `GET /items` returns `200` with an array of rows, newest first.

**Known Issues:** None new. One pre-existing inconsistency noticed (not fixed this step — flagging per `CLAUDE_WORKFLOW.md` Section 4 rather than silently working around it): `shared/src/types/item.ts`'s `Item.user_id` is typed as a required `string`, but the actual migration (`database/migrations/0001_create_item_table.sql`) has `user_id` as nullable, deliberately, until auth exists (Decision #6). Worked around locally in the new test files with an explicit cast; the type itself is unchanged, pending your call on whether to widen it to `string | null` now or when auth actually lands.

**Scope Boundaries:** MVP only. Text-only capture; no URL/file upload, no auth/RLS, no filtering/pagination on `GET /items`, no AI tagging/summary/embedding (all Phase 1). `additionalProperties: false` on the request schema means sending `source_type` values other than `"text"`, or a `source_url`, is rejected with `400`, not silently ignored.

**Definition of Done:**
- [x] `backend/src/db/items.ts` — repository interface + real Supabase implementation, typechecks, builds
- [x] `backend/src/services/items.ts` — `createItem`/`listItems`, injectable repository for tests
- [x] `backend/src/routes/items.ts` — `POST /items` (schema-validated) + `GET /items`, injectable service deps for tests
- [x] `backend/src/index.ts` — registers the new route
- [x] Automated tests: 4 service-layer (happy + failure × create/list) + 6 route-layer (2 validation-failure, happy + failure × POST/GET) — all pass in sandbox without any live DB or `.env`
- [x] Sandbox-validated: `npm run typecheck --workspaces`, `npm run build`, `npm run test` all clean
- [ ] **User action required:** run the commands below against your real, connected Supabase project and confirm `POST /items` / `GET /items` actually work end-to-end — sandbox validation is not that confirmation
- [ ] Once confirmed: mark this feature done in `PROJECT_STATE.md`; Phase 0 is then complete and the next feature is Phase 1's capture UI / processing pipeline
