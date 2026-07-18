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
