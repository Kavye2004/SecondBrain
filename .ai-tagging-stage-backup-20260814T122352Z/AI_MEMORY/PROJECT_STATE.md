# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** August 8, 2026

---

## Current Milestone
**Phase 0 is complete** — confirmed by the developer at the start of this session ("Phase 0 is fully complete and validated locally"), closing out the authentication step's pending confirmation. **Phase 1 has begun.** This session is Phase 1's first step: the capture pipeline foundation — worker job architecture, queue registration, job types, and the item processing lifecycle (`status: "processing"` → `"ready"`/`"failed"`), with zero real processing stages implemented yet (extraction/OCR/transcription/tagging/embedding are all explicitly future steps). Full reasoning: `adr/0009-capture-pipeline-job-architecture.md`; log entry: `DECISIONS.md` Decision #13.

## Current Feature
Capture pipeline foundation. `POST /items` now enqueues a `"process-item"` BullMQ job immediately after every successful insert (`backend/src/queue/item-processing.ts`); `worker/` consumes it and runs the item through `worker/src/jobs/process-item.ts`'s `processItemJob`, which — with an empty `PIPELINE_STAGES` array — currently just proves the lifecycle: every job ends with the item at `status: "ready"` or `"failed"`, never stuck at `"processing"` because of an unhandled error. New layers: `backend/src/queue/item-processing.ts`; `worker/src/{config,db,jobs,queue}/*`. Sandbox-validated (typecheck, build, and 33/33 tests green — 30 backend, 3 worker — in the AI's own sandbox copy of this repo) — **not yet confirmed on the developer's machine.** See this step's delivered response for exact commands.

## Overall Progress
**Phase 0: 100%, confirmed complete.** Phase 1: just begun — this is its first step (capture pipeline *infrastructure*, no actual processing logic yet). Remaining Phase 1 work per PRD Section 7.1: URL/file capture (currently text-only), the real processing stages (extraction, OCR, transcription, tagging/summary, embedding) that plug into this session's `PIPELINE_STAGES` array, semantic search, and RAG chat with citations.

## Folder Structure
Confirmed in `ARCHITECTURE.md` Section 2, now including this session's additions: `backend/src/queue/` (BullMQ producer) alongside the existing `{routes,services,db,plugins,config}/`; `worker/src/{config,db,jobs,queue}/` (worker now has real structure, not just a placeholder `index.ts`). `frontend/` remains scaffolded only — no real feature code yet.

## Architecture Overview
See `ARCHITECTURE.md`, especially Section 7 (Queue System, filled in this session with the concrete job design). Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Scaffolded (Next.js + Tailwind + PWA manifest, placeholder page) — no real UI yet, no login UI |
| Backend | `GET /health` (unauthenticated), `POST`/`GET /items` (authenticated, layered, now also enqueues processing) — developer-confirmed working end-to-end, including auth, as of this session's start |
| Worker | **First real code this session.** BullMQ `Worker` registered and consuming `"item-processing"` jobs; item lifecycle (`processing` → `ready`/`failed`) implemented and unit-tested. Zero real processing stages yet — extraction/OCR/transcription/tagging/embedding are all still Phase 1 future steps |
| AI pipeline (tagging/embedding/chat) | Not started — this is exactly what `PIPELINE_STAGES` (worker/src/jobs/process-item.ts) is waiting for |
| Database | `item` table confirmed applied; no schema change this session. `item.user_id` still nullable at the DB level (deliberately deferred, see `DATABASE_SCHEMA.md`) |
| Deployment | Not started (not needed until Phase 1+ — see `ARCHITECTURE.md` Section 9) |

## Completed Features
**Phase 0, developer-confirmed complete this session:** monorepo, governance/ADRs/AI_MEMORY/BOOK, Supabase integration, authentication, item CRUD, layered backend architecture, tests, documentation. **This session, sandbox-validated but not yet developer-confirmed:** the capture pipeline foundation described above.

## Pending Features
Everything Phase 1 still needs per PRD Section 7.1, none of it built yet: URL/file capture (extraction, OCR, transcription depending on source type), AI auto-tagging + summary, vector embedding + semantic search, RAG chat with citations, item list/grid UI. Each future processing stage has an exact place to plug in now (`PIPELINE_STAGES`, see Current Feature above) — see `TASK_CONTEXT.md` → Scope Boundaries for what was deliberately excluded from this specific step.

## Current Bugs
None open.

## Known Limitations
- **No reconciliation sweep for stuck items.** If a `process-item` job is lost entirely (Redis restart without persistence, worker crash before BullMQ's stalled-job detection), the item is left at `status: "processing"` forever with nothing currently checking for it. `item_status_idx` exists and is the natural index for a future periodic sweep — not built yet. See `DATABASE_SCHEMA.md` → Known Limitations and `adr/0009-capture-pipeline-job-architecture.md` → Consequences.
- **`status: "ready"` does not yet mean "processed."** With zero real pipeline stages, every item currently flips from `"processing"` to `"ready"` almost immediately, with no actual extraction/tagging/summary/embedding having happened. Don't mistake `"ready"` for "the AI pipeline ran" until real stages exist — see `API_SPEC.md` → `POST /items`.
- **Enqueue failures are invisible to the client.** If a job fails to enqueue after a successful item insert, `POST /items` still returns `201` (per PRD Section 9 — never lose the raw captured item) and the failure is only logged server-side. There is currently no way for a caller to detect this happened short of noticing the item never leaves `"processing"`.
- `item.user_id` is application-enforced but not yet database-enforced (nullable column) — unchanged from the authentication step; see `DATABASE_SCHEMA.md` → Migration History. No login UI exists yet (Phase 1 frontend work) — see `API_SPEC.md` → Authentication for how to get a token manually.

## Environment Variables
`.env.example` at the repo root. New this session: `REDIS_URL` is now actually used (was previously reserved/unused) — both backend (producer) and worker (consumer) read it. `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` are now also read by `worker/` (its own separate client, `worker/src/db/supabase.ts`) in addition to `backend/`. No other env vars changed — `AUTH_ALLOWED_EMAIL`, `SUPABASE_ANON_KEY`, `DATABASE_URL`, `PORT` unchanged from the authentication step. Still reserved, not yet used: `LLM_API_KEY`, `TRANSCRIPTION_API_KEY` (first real processing stage).

## Installed Dependencies
New this session: `bullmq` + `ioredis` added to `backend/package.json` (previously only in `worker/`'s — backend now needs them too, to enqueue jobs); `@supabase/supabase-js` added to `worker/package.json` (worker's own client). Versions kept identical across packages that share a dependency, deliberately (`adr/0009-capture-pipeline-job-architecture.md`). No other new dependencies. Full list per-package in each `package.json`.

## Current Branch
`main` (confirm exact branch name locally with `git branch`).

## Build Status
Sandbox-validated this session, in the AI's own copy of this repository: `npm run typecheck` (all 4 workspaces clean), `npm run build` (all 4 workspaces clean), `npm run test` (33/33 passing — 30 backend, 3 worker, both credential-free). **None of this has been confirmed on the developer's actual machine yet** — see this session's delivered response for the exact commands to run. Node v22 in-sandbox vs. the developer's actual Node version — not expected to matter for this code.

## Last Successful Test
Sandbox only, this session: 33/33 total. Backend (30, up from 27): `health.test.ts` (2, untouched), `routes/items.test.ts` (9, +1 for the enqueue-failure-still-201 case), `services/items.test.ts` (6, +2 for enqueue success/failure), `services/auth.test.ts` (9, untouched), `plugins/auth.test.ts` (4, untouched). Worker (3, all new): `jobs/process-item.test.ts` — happy path, failure-falls-back-to-failed, and fallback-write-itself-throwing-doesn't-mask-the-original-error. Not yet reconfirmed on the developer's machine.

## Next Milestone
Confirm this session locally (see delivered response). Once confirmed, the next Phase 1 step is picking one real processing stage — most likely text extraction for URL captures, since it's the simplest and most PRD-central (FR-1, FR-7) — and implementing it as the first real entry in `PIPELINE_STAGES`, per `.meta/CLAUDE_WORKFLOW.md`'s one-step-at-a-time discipline. Not started, not planned in detail yet, deliberately left for its own future step.

## Important Decisions
See `DECISIONS.md`, and `adr/` for the decisions substantial enough to have a full standalone record (including this session's `adr/0009-capture-pipeline-job-architecture.md`).

## Lessons Learned
No new process lessons this session — this was a clean implementation against already-established patterns (the repository/DI pattern from Decision #11, extended to a new kind of I/O), not a bug-fix or documentation-drift session. One technical note worth recording for future sessions: ioredis's default export loses its TypeScript construct signature under this project's `moduleResolution: NodeNext` (a known interop quirk between ioredis's CJS build and NodeNext's type resolution, confirmed by direct sandbox testing — the *runtime* default export works fine, only the *type* is affected). Fixed by importing the named `Redis` export instead (`import { Redis as IORedis } from "ioredis"`) — same class, no interop issue. See `backend/src/queue/item-processing.ts`'s import comment.
