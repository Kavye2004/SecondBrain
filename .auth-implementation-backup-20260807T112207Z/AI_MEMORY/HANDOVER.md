# HANDOVER.md — Second Brain

> If a future conversation starts with zero chat history, this file (plus PROJECT_STATE.md, ARCHITECTURE.md, TASK_CONTEXT.md, DECISIONS.md) should be enough to pick up exactly where things left off. Overwrite this at the end of every session.

---

**Current milestone:** Phase 0 — Project Setup (PRD Section 16: "Project setup, auth, DB schema, basic item CRUD"). Repo scaffolded and verified; DB migration + Supabase client written and now real-machine-tested by the user for the first time this session — one bug found and fixed (see below), re-confirmation still pending.

**Current feature:** Database connection & first migration (still — this session was a bug fix within that same feature, not a new one).

**Current architecture:** Unchanged. See `ARCHITECTURE.md`.

**Files modified this session (July 19, 2026, bug-fix step):**
- Modified: `backend/src/db/verify-connection.ts` only — explicit root-`.env` path resolution instead of `import "dotenv/config"`'s cwd-relative default; `supabase.js` import changed from static to dynamic (see Known Bugs for why). Nothing else in `backend/`, `frontend/`, `worker/`, `shared/`, or `database/` was touched, per this step's explicit scope.
- Memory files updated: `HANDOVER.md` (this file, overwritten), `PROJECT_STATE.md` (Build Status, Last Successful Test, Current Bugs, Lessons Learned), `CHANGELOG.md` (new entry), `BOOK/Volume_01_Foundation.md` (short addendum to Section 1.8 — not a new numbered section).

**What actually happened this session:** The user ran the commands from the previous step on their real machine for the first time (`das@Mac-Hai-Yeh`, macOS, Node v26.5.0) and shared real terminal output — the first non-sandbox confirmation this project has had. Three of four commands passed clean: `npm run typecheck --workspaces` (all 4 packages), `npm run test --workspace=backend` (2/2), `npm run build --workspace=backend`. The fourth, `npm run verify:db --workspace=backend`, failed with the "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" error — but the user's own bug report ("only works if I manually copy the root `.env` into `backend/.env`") implies their Supabase project, real credentials, and the migration itself are already correctly set up; only the `.env` file-loading path was broken. See Known Bugs for the fix.

**Current TODO:**
1. ~~Answer PRD Section 20 open questions~~ ✅ Done July 18, 2026 — Decisions #1–#7.
2. ~~Scaffold repo~~ ✅ Done July 18, 2026 — Decision #8.
3. **Set up database, create `item` table** — migration written July 19. User's own local testing implies it's already applied and working (see "What actually happened," above) but this hasn't been said explicitly yet — confirm with the next `verify:db` run, now that the loading bug is fixed.
4. Build `POST /items` + `GET /items` (text-only, no AI pipeline yet) — next feature after #3 is explicitly confirmed.
5. Continue `BOOK/Volume_01_Foundation.md` documenting every step above.

**Known Bugs:** None open. One real bug found and fixed this session, caught by the user's actual terminal (not sandbox validation): `backend/src/db/verify-connection.ts` used `import "dotenv/config"`, which resolves `.env` relative to `process.cwd()` — but `npm run verify:db --workspace=backend` runs with `backend/` as the cwd (npm workspaces behavior), so it silently missed the real root `.env`. Fixed by resolving the root `.env` path explicitly from the script's own file location instead of trusting cwd, and — because `supabase.ts` reads `process.env` at import time and static imports are hoisted before other top-level code — switching `supabase.js`'s import from static to dynamic so it's evaluated *after* the explicit `.env` load runs, not before. Sandbox-verified: reproduces the exact `--workspace` cwd, confirms the fixed script reaches a real network call instead of the credential error. **Not yet re-confirmed on the user's machine** — that's the next terminal output needed.

**Next exact step:** User re-runs `npm run verify:db --workspace=backend` (root `.env` only — no `backend/.env` needed or wanted now) and shares the output. If it reports a successful connection, Phase 0's DB step is fully confirmed and the next feature is `POST /items` + `GET /items`.

**Commands to run:** `npm run verify:db --workspace=backend` from the repo root. Nothing else changed, so no reinstall needed.

**Current branch:** `main` (assumed default — confirm locally with `git branch`).

**Current dependencies:** Unchanged this session.

**Things NOT to change:** The PRD (`PRD/second-brain-app-PRD.md`) is the source of truth for scope. This session's fix was scoped to exactly one file (`verify-connection.ts`) per explicit instruction — `supabase.ts` was deliberately left untouched even though it's related, since it wasn't the source of the bug.

**Warnings:** Don't build any automated scraping against Instagram/TikTok/YouTube — PRD Section 17 flags this as a Terms-of-Service risk. Capture stays user-initiated. The Supabase **service-role** key (`SUPABASE_SERVICE_ROLE_KEY`) bypasses Row Level Security — it belongs in `backend/`/`worker/` `.env` only, never in `frontend/` or anything shipped to a browser. Also now explicit given this session's bug: only the **root** `.env` should exist — don't reintroduce a `backend/.env` as a workaround, since the code now reads the root file directly regardless of cwd.

**Latest successful build (confirmed by user, real machine):** July 19, 2026 — `npm run typecheck --workspaces` (all 4 packages), `npm run build --workspace=backend`.

**Latest successful test (confirmed by user, real machine):** July 19, 2026 — `backend/src/routes/health.test.ts`, 2/2 passing.

**This session's sandbox validation (informational — the fix itself still needs the user's own confirmation):** Reproduced the reported bug's exact conditions (npm workspace `--workspace` cwd, root `.env` present, no `backend/.env`) and confirmed the fixed script now reaches a real Supabase network call instead of failing on missing credentials. Re-ran `npm install`, `npm run typecheck --workspaces`, `npm run test --workspace=backend` (2/2), `npm run build --workspace=backend` — all clean after the fix.

**Latest database schema:** `database/migrations/0001_create_item_table.sql`. Very likely already applied on the user's Supabase project (see "What actually happened," above) — awaiting explicit confirmation via the next `verify:db` run.

**Current environment variables:** Root `.env` only — the whole point of this session's fix. No `backend/.env` should exist.

**Current AI pipeline:** Not built. Planned: extraction → LLM tagging/summary → embedding (PRD Section 10) — Phase 1, after Phase 0's `item` CRUD lands.

**Remaining roadmap:** Full PRD Sections 7.1–7.3 (MVP → V2 → V3). Immediately: confirm this fix, then `POST /items`/`GET /items` to close out Phase 0, then Phase 1 (capture UI + processing pipeline).
