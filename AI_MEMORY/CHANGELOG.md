# CHANGELOG.md — Second Brain

> Every completed change: Date, Files Changed, Reason, Impact, Breaking Changes.

---

## July 16, 2026
**Files changed:** `second-brain-app-PRD.md` (created), `docs/*.md` (created — PROJECT_STATE, ARCHITECTURE, DECISIONS, TASK_CONTEXT, CODING_STANDARDS, API_SPEC, DATABASE_SCHEMA, HANDOVER, CHANGELOG), `BOOK/TABLE_OF_CONTENTS.md` (created)
**Reason:** Initial PRD written, then full project-memory documentation scaffold seeded from it, ready to hand to a coding assistant for Phase 0.
**Impact:** No code exists yet — this is the planning/documentation foundation only.
**Breaking Changes:** None (nothing to break yet).
**Correction (added July 18, 2026):** The paths above say `docs/*.md`; the files actually live under `AI_MEMORY/*.md` in the repo as delivered, and the PRD lives at `PRD/second-brain-app-PRD.md`. Left this entry's original text as-is (changelog entries aren't rewritten) — see the July 18 entries below for the accurate paths.

---

## July 18, 2026
**Files changed:** `AI_MEMORY/DECISIONS.md` (Decisions #1–#4 marked CONFIRMED; #5, #6, #7 added), `AI_MEMORY/ARCHITECTURE.md` (folder structure section rewritten to match the real on-disk layout and confirmed stack; Queue System and Deployment sections filled in), `AI_MEMORY/PROJECT_STATE.md` (current feature, folder structure, environment variables updated), `AI_MEMORY/TASK_CONTEXT.md` (dependencies list filled in, first Definition-of-Done item checked off), `AI_MEMORY/HANDOVER.md` (TODO/next-step updated), `BOOK/TABLE_OF_CONTENTS.md` and `BOOK/Volume-01-Foundation.md` (created — first entry: stack decision reasoning).
**Reason:** User confirmed the platform (Next.js + PWA), backend language (Node.js/Fastify), and infra approach (Supabase) that PRD Section 20 left open. This unblocks Phase 0 repo scaffolding.
**Impact:** Still no application code. This closes the planning/decision gate; the next step is the first real scaffolding commit.
**Breaking Changes:** None.

---

## July 18, 2026 (consistency pass)
**Files changed:** `AI_MEMORY/CODING_STANDARDS.md` (Folder Conventions section rewritten — was still describing the old `src/frontend`/`src/backend`/`docs/`-as-memory scheme, out of sync with the confirmed `ARCHITECTURE.md` layout), `AI_MEMORY/HANDOVER.md` and `AI_MEMORY/PROJECT_STATE.md` (corrected "repo not initialized" wording — the repo was already initialized per project kickoff; corrected PRD path references to `PRD/second-brain-app-PRD.md`), `README.md` (Tech Stack section filled in — was still "Coming Soon" despite the stack being confirmed).
**Reason:** User flagged that the memory files were drafted before the repo's actual state (real folder layout, initialized status, confirmed stack) had fully settled, and asked for a reconciliation pass before Phase 0 implementation begins.
**Impact:** Documentation-only, no application code. Memory files now consistently describe the same repo structure and status everywhere.
**Breaking Changes:** None.

---

## July 18, 2026 (repo scaffolded)
**Files changed:** Root: `package.json` (npm workspaces), `tsconfig.base.json`, `.env.example`, `.gitignore` (fixed a bug where `.env.*` would have also ignored `.env.example`). `frontend/`: full Next.js 16 + Tailwind v4 + PWA manifest app, created via `create-next-app` then adapted (removed Google Fonts dependency, removed default branding/boilerplate, added `@second-brain/shared` workspace dependency). `backend/`: Fastify server with `/health` route, consistent `{ error: { code, message } }` error shape, and a co-located happy-path + 404 test. `worker/`: BullMQ/ioredis/pino dependencies wired, placeholder entry point (no real queues — that's Phase 1). `shared/`: TypeScript types for all 5 entities in `DATABASE_SCHEMA.md`. `database/README.md`, `tests/README.md` (placeholders explaining what goes there). `AI_MEMORY/DECISIONS.md` (#8 added — npm workspaces).
**Reason:** First item of actual Phase 0 implementation — turn the confirmed stack decisions into a real, runnable repo.
**Impact:** Repo now installs (`npm install`), typechecks, tests, and builds successfully across all four packages. No database, no real API endpoints yet — `GET /health` is the only working route.
**Bugs caught and fixed before shipping:** (1) TypeScript strict mode flagged the Fastify error-handler's `err` param as `unknown` — fixed by explicitly typing it as `FastifyError`. (2) The backend test script hung indefinitely — `backend/src/index.ts` was starting a real server on import because `NODE_ENV` wasn't set to `test` during the test run; fixed by setting it in the `test` npm script. (3) `next build` failed in this sandbox because `next/font/google` fetches font files from Google at build time, and this sandbox can't reach `fonts.googleapis.com` — resolved by dropping the Google Fonts dependency in favor of a system font stack, which also removes an external build-time dependency for real deployments.
**Breaking Changes:** None (first code in the repo).

---

## July 19, 2026 (database connection & first migration)
**Files changed:** New: `database/migrations/0001_create_item_table.sql`, `backend/src/db/supabase.ts`, `backend/src/db/verify-connection.ts`, `.env.example` (root). Modified: `backend/package.json` (`@supabase/supabase-js` + `verify:db` script), `.gitignore`, `database/README.md`. Deleted: `backend/index.ts`, `shared/project.ts` (orphaned duplicates from scaffolding). Memory: `TASK_CONTEXT.md`, `PROJECT_STATE.md`, `HANDOVER.md`, `DECISIONS.md` (#9), `DATABASE_SCHEMA.md`, `BOOK/Volume_01_Foundation.md`, `BOOK/TABLE_OF_CONTENTS.md`.
**Reason:** First real database work — turn Decision #4 (Supabase) into a queryable `item` table and a backend client, per `HANDOVER.md`'s documented next step. Kept as its own step separate from `POST /items`/`GET /items` so each is independently reviewable.
**Impact:** No behavior change yet for the running app (`GET /health` is still the only live route) — this is schema + plumbing, not applied to any real database until the user runs the commands provided.
**Bugs/inconsistencies found and actually fixed this time:** The July 18 "repo scaffolded" entry above claims `.env.example` was created and a `.gitignore` bug (`.env.*` also matching `.env.example`) was fixed. Neither was true in the delivered files — `.env.example` didn't exist, and `.gitignore` still had the unqualified `.env.*` line. Root cause unclear (most likely: those specific files were dropped somewhere between being written and being packaged into the delivered export). Both are now genuinely fixed here, and the `.gitignore` fix was verified with a real `git add` dry-run in a scratch directory (`.env.example` gets tracked; `.env`/`.env.local`/`.env.production` stay ignored). **Lesson:** when a changelog entry claims a file was created or a bug was fixed, a future session should verify the file's actual presence/content in the delivered export before trusting the claim — don't assume documentation is accurate just because it's detailed. Logged in `PROJECT_STATE.md` → Lessons Learned too.
**Breaking Changes:** None.

---

## July 19, 2026 (Architecture Decision Records)
**Files changed:** New: `adr/README.md`, `adr/TEMPLATE.md`, `adr/0001-use-monorepo.md` through `adr/0007-documentation-driven-development.md` (7 ADRs). Memory: `AI_MEMORY/DECISIONS.md` (Decision #10 added; cross-reference lines added to Decisions #5 and #8, no other content changed), `AI_MEMORY/ARCHITECTURE.md` (Section 11, one line). `BOOK/Volume_01_Foundation.md` and `BOOK/TABLE_OF_CONTENTS.md` updated. No application code touched.
**Reason:** Formalize the project's most consequential existing decisions (monorepo, API-first architecture, Fastify, Next.js, TypeScript, npm workspaces, and the documentation system itself) into full, standalone records with complete alternatives-considered and consequences sections — depth `DECISIONS.md`'s chronological log format isn't meant to hold. See Decision #10.
**Impact:** Documentation only. No behavior change, no dependency change, no code touched — verified nothing outside `adr/`, the specific `AI_MEMORY/` lines noted above, and `BOOK/` changed.
**Breaking Changes:** None.

---

## July 19, 2026 (fix: verify:db couldn't find root .env)
**Files changed:** Modified: `backend/src/db/verify-connection.ts`. Memory: `AI_MEMORY/HANDOVER.md` (overwritten), `AI_MEMORY/PROJECT_STATE.md` (Build Status, Last Successful Test, Current Bugs, Lessons Learned). `BOOK/Volume_01_Foundation.md` (addendum to Section 1.8). Nothing else touched, per this step's explicit scope.
**Reason:** First real bug caught by the user's own terminal, not sandbox validation: `npm run verify:db --workspace=backend` failed with the "Missing SUPABASE_URL..." error even with a correctly-filled-in root `.env` present — it only worked if `.env` was manually copied into `backend/.env`. Root cause: `verify-connection.ts` used `import "dotenv/config"`, which resolves `.env` relative to `process.cwd()`; `npm run ... --workspace=backend` sets `cwd` to `backend/`, not the repo root, so the default lookup silently missed the real file.
**Fix:** Resolve the root `.env` path explicitly from the script's own file location (`fileURLToPath(import.meta.url)` + `resolve(__dirname, "../../../.env")`) instead of relying on `process.cwd()`. Because `supabase.ts` reads `process.env` at import time and static imports are hoisted before other top-level code runs, `supabase.js` is now imported dynamically inside `main()`, after the explicit `.env` load — a static import here would have reproduced the exact bug being fixed, just one line later.
**Verified:** Sandbox-reproduced the exact failure (ran the fixed script via `npm run verify:db --workspace=backend` with only a root `.env` present, no `backend/.env`) — it now reaches a real network call (`fetch failed` against a placeholder Supabase URL) instead of the credential error, confirming the env file loads correctly regardless of invocation cwd. Also re-ran and confirmed clean: `npm run typecheck --workspaces` (all 4 packages), `npm run test --workspace=backend` (2/2), `npm run build --workspace=backend`. **Not yet re-confirmed on the user's actual machine** — that's the next terminal output needed.
**Breaking Changes:** None.

---

## August 6, 2026 (documentation catch-up — item CRUD + env-loading generalization)
**Files changed:** None (documentation only — no code touched by this entry).
**Reason:** This session (authentication, entry below) started by reading the full repo per `.meta/CLAUDE_WORKFLOW.md`'s required first step, and found `AI_MEMORY/PROJECT_STATE.md`, `TASK_CONTEXT.md`, and `HANDOVER.md` all still describing the state as of the "fix: verify:db couldn't find root .env" entry above — even though the actual repository contains a fully working, layered `POST /items` + `GET /items` (`backend/src/{routes,services,db}/items.ts`, all with passing tests) and a generalized `backend/src/config/load-env.ts` module (used by both `index.ts` and `verify-connection.ts`) that doesn't appear in any entry above. Two on-disk timestamped backup directories corroborate this: `.architecture-fix-backup-20260723T034102Z/` (pre-dates a fix that split what was originally a single-file `items.ts` into the current `db/`/`services/`/`routes/` layering) and `.backend-env-loading-fix-backup-20260804T190814Z/` (pre-dates the `verify-connection.ts`-only fix above being generalized into `config/load-env.ts`). Per the developer's own status report at the start of this session, both items CRUD and the env-loading generalization are complete and were validated on their machine (`POST`/`GET /items` confirmed working against real Supabase; typecheck/test/build all passing).
**Impact:** Brings `PROJECT_STATE.md`, `TASK_CONTEXT.md` (fully overwritten for the new current feature, per its own convention), and `HANDOVER.md` (fully overwritten, per its own convention) in line with the actual repository state and the developer's confirmed status, before adding this session's own authentication work on top. This entry itself does not re-verify the item-CRUD or env-loading work independently — it records that it was reported done and is reflected as such in the docs from this point forward. No code changed as part of catching the documentation up.
**Note for future sessions:** `PROJECT_STATE.md` → Lessons Learned has the fuller reflection on why this happened and what it implies for treating `AI_MEMORY/` claims as current without cross-checking the real repo state and the developer's own report at the start of a session.
**Breaking Changes:** None.

---

## August 6, 2026 (authentication)
**Files changed:** New: `backend/src/db/auth.ts`, `backend/src/services/auth.ts`, `backend/src/plugins/auth.ts`, `backend/src/services/auth.test.ts`, `backend/src/plugins/auth.test.ts`, `adr/0008-single-user-authentication.md`, `BOOK/Volume_07_Authentication.md`. Modified: `backend/src/db/items.ts`, `backend/src/services/items.ts`, `backend/src/routes/items.ts` (both endpoints now require auth; `user_id` threaded through), `backend/src/services/items.test.ts`, `backend/src/routes/items.test.ts`, `.env.example` (`AUTH_ALLOWED_EMAIL` added, stale `SESSION_SECRET` removed), `adr/README.md`. Memory: `AI_MEMORY/DECISIONS.md` (#12), `ARCHITECTURE.md` (Sections 8 and 10 filled in), `API_SPEC.md` (Authentication section; both item endpoints updated), `DATABASE_SCHEMA.md` (Migration History, new Known Limitations), `PROJECT_STATE.md`, `TASK_CONTEXT.md`, `HANDOVER.md` (all three, see the catch-up entry above for why these needed more than the usual incremental update), `BOOK/TABLE_OF_CONTENTS.md`.
**Reason:** Last remaining Phase 0 deliverable per PRD Section 16. Full design reasoning in `adr/0008-single-user-authentication.md`; summary log entry in `DECISIONS.md` Decision #12.
**Impact:** `POST /items` and `GET /items` now require `Authorization: Bearer <token>` (a Supabase Auth access token) and return `401` without one — this is an intentional behavior change, not a bug, per this step's explicit requirements. `item.user_id` is now set on every insert and `GET /items` is scoped to it; item rows created before this change (`user_id = null`) will no longer appear in `GET /items` unless manually backfilled (see `DATABASE_SCHEMA.md` → Known Limitations). No new dependency added. No database migration this step — `item.user_id` stays nullable at the DB level; a follow-up migration to tighten it is planned but deliberately deferred (see `DATABASE_SCHEMA.md` → Migration History).
**Verified:** Sandbox-validated only, this session: `npm install`, `npm run typecheck` (4/4 workspaces), `npm run build` (4/4 workspaces), `npm run test` (27/27 backend tests — 8 route-layer item tests including 2 new 401 cases, 4 service-layer item tests, 9 service-layer auth tests, 4 plugin-layer auth tests, 2 pre-existing health tests, all untouched). **Not yet confirmed on the developer's actual machine** — that, plus the manual Supabase Auth flow (creating the one user, obtaining a token, confirming both endpoints enforce it end-to-end), is the next real-terminal output needed. See this session's delivered response for exact commands.
**Breaking Changes:** Yes, intentionally — any existing client calling `POST`/`GET /items` without an `Authorization` header will now get `401` instead of succeeding. There is no other consumer of this API yet (no frontend built against it), so the practical impact today is limited to the developer's own manual testing workflow, which this step's Manual Tests account for.
