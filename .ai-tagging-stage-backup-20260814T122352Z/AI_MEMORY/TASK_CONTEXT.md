# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 1 (MVP) — first step. Phase 0 confirmed complete by the developer at the start of this session.

**Current Feature:** Capture pipeline foundation — worker job architecture, queue registration, job types, and the item processing lifecycle. Full design reasoning: `adr/0009-capture-pipeline-job-architecture.md`; log entry: `AI_MEMORY/DECISIONS.md` Decision #13.

**Objective:** Build the infrastructure that lets `POST /items` hand a newly created item off to `worker/` for background processing, and lets that processing end with the item at `status: "ready"` or `status: "failed"` — without implementing any of the actual processing yet (no extraction, no OCR, no transcription, no AI tagging/summary, no embeddings). This is deliberately an empty pipeline with a real, working, tested lifecycle around it, so each future stage is a small, isolated addition rather than a redesign.

**Files changed:**
- New (shared): `shared/src/types/job.ts` (`QueueName`, `JobType`, `ProcessItemJobData`)
- New (backend): `backend/src/queue/item-processing.ts` (BullMQ producer — `enqueueProcessItem`)
- New (worker): `worker/src/config/load-env.ts`, `worker/src/db/supabase.ts`, `worker/src/db/items.ts`, `worker/src/jobs/process-item.ts`, `worker/src/jobs/process-item.test.ts`, `worker/src/queue/item-processing.ts`
- New (docs): `adr/0009-capture-pipeline-job-architecture.md`
- Modified: `shared/src/index.ts` (export job.ts), `backend/src/services/items.ts` (`createItem` enqueues after insert; `CreateItemResult` gains optional `enqueueError`), `backend/src/services/items.test.ts` (fake queue injected; 2 new tests), `backend/src/routes/items.ts` (logs `enqueueError` if present; still 201), `backend/src/routes/items.test.ts` (1 new test), `backend/package.json` (`bullmq`, `ioredis` added), `worker/package.json` (`@supabase/supabase-js` added; `test` script added), `worker/src/index.ts` (real entrypoint replacing the Phase 0 placeholder), `.env.example` (`REDIS_URL`/Supabase var comments updated — now actually in use), `adr/README.md` (index table)
- Memory: `AI_MEMORY/DECISIONS.md` (#13), `ARCHITECTURE.md` (Section 7 filled in, Section 2 folder tree updated), `API_SPEC.md` (`POST /items` — enqueue behavior, `"ready"` caveat), `DATABASE_SCHEMA.md` (`item_status_idx` comment corrected, new Known Limitations entry), `PROJECT_STATE.md`, `TASK_CONTEXT.md` (this file), `HANDOVER.md`, `CHANGELOG.md`, `BOOK/Volume_03_Backend.md` (sections 3.6–3.10 added), `BOOK/TABLE_OF_CONTENTS.md`

**Files that must NOT be modified:** `database/migrations/0001_create_item_table.sql` (no schema change this step — see Known Issues), `backend/src/db/auth.ts`, `backend/src/plugins/auth.ts`, `backend/src/routes/health.*`, `backend/src/index.ts` — all untouched. `index.ts` needs no change: `services/items.ts` wires its own default queue internally, same pattern already established for auth's default preHandler.

**Dependencies involved:** `bullmq` + `ioredis` added to `backend/package.json` (already present in `worker/`'s — extending an already-decided dependency to a second package, not a new technology choice). `@supabase/supabase-js` added to `worker/package.json` (already present in `backend/`'s). No genuinely new dependency introduced.

**Current APIs:** `GET /health`, `POST /items`, `GET /items` — no new HTTP endpoints this step (this is entirely backend-internal/worker infrastructure). `POST /items`'s behavior changes (enqueues a job, may return `enqueueError` server-side-only) but its request/response shape does not.

**Database tables involved:** `item` — no migration change this step. Behavior change without a schema change: `item.status` now gets written by `worker/` (via its own Supabase client), not just read by `backend/`.

**Expected Output:** Once the developer runs `backend/` and `worker/` together against a real Supabase project and a running Redis instance, creating an item via `POST /items` results in its `status` flipping from `"processing"` to `"ready"` within moments (worker log: `"item processed"`), with no actual content changes yet (see Known Issues — this is expected, not a bug).

**Known Issues:**
- *New, deliberately deferred, not a bug:* zero real processing stages exist yet — `PIPELINE_STAGES` in `worker/src/jobs/process-item.ts` is intentionally empty. An item reaching `"ready"` right now means only "the pipeline ran without error," not "extraction/tagging/summary/embedding happened." Flagged prominently in `API_SPEC.md` and `PROJECT_STATE.md` specifically so a future session (or the developer testing this manually) doesn't mistake this for a bug.
- *New, deliberately deferred, not a bug:* no reconciliation sweep exists for items whose job is lost entirely (Redis restart, worker crash before BullMQ's stalled-job detection) — such an item stays at `status: "processing"` forever. `item_status_idx` already exists to support a future periodic sweep. See `DATABASE_SCHEMA.md` → Known Limitations and the ADR's Consequences.
- *Carried over from the authentication step, still not addressed (deliberately out of this step's scope too):* `item.user_id` is still nullable at the database level; the planned `not null references auth.users(id)` migration remains deferred. Not touched this step — no schema change was needed for the capture pipeline foundation.
- *New technical note, not a bug — already fixed:* ioredis's default export loses its TypeScript construct signature under this project's `moduleResolution: NodeNext` (confirmed via direct sandbox testing — a real interop quirk, not a mistake in this code). Fixed by using the named `Redis` export instead. See `backend/src/queue/item-processing.ts`'s import comment and `PROJECT_STATE.md` → Lessons Learned.

**Scope Boundaries:** Infrastructure only. Explicitly not built this step, per the developer's own instructions: embeddings, semantic search, AI summarization, OCR, transcription, chat. Also not built: URL/file capture (still text-only, unchanged from Phase 0), any real `PIPELINE_STAGES` entry, a reconciliation sweep for stuck items, the deferred `item.user_id` database migration, any frontend work, any change to existing HTTP endpoint shapes.

- *New, found during the developer's local validation of this step, fixed August 11, 2026:* backend failed to load `REDIS_URL` when enqueueing (`worker` loaded it fine; Supabase/auth in the same backend process worked fine — only the queue producer failed). Fixed in `backend/src/queue/item-processing.ts` by adding a defensive `loadRootEnv()` call and switching `bullmq`/`ioredis` to dynamic imports, matching `db/supabase.ts`'s established pattern. Full writeup: `AI_MEMORY/CHANGELOG.md`'s August 11, 2026 entry. Not yet reconfirmed against the developer's real Redis instance.

**Definition of Done:**
- [x] `shared/src/types/job.ts` — `QueueName`/`JobType`/`ProcessItemJobData`, exported from `shared/src/index.ts`, typechecks
- [x] `backend/src/queue/item-processing.ts` — `ItemProcessingQueue` interface + real BullMQ-backed implementation, injectable
- [x] `backend/src/services/items.ts` — `createItem` enqueues after insert; enqueue failure never fails the request
- [x] `worker/src/config/load-env.ts`, `worker/src/db/supabase.ts`, `worker/src/db/items.ts` — worker's own env loading, Supabase client, and narrow items repository (status updates only)
- [x] `worker/src/jobs/process-item.ts` — `processItemJob`, the item lifecycle logic, with an empty (extensible) `PIPELINE_STAGES` array
- [x] `worker/src/queue/item-processing.ts` — BullMQ `Worker` registered, wired to `processItemJob`, with logging on completion/failure
- [x] `worker/src/index.ts` — real entrypoint, graceful shutdown on SIGINT/SIGTERM
- [x] Automated tests: 3 new worker tests (happy path, failure-falls-back-to-failed, fallback-write-itself-throwing) + 3 new backend tests (enqueue-called-correctly, enqueue-failure-still-201 at both service and route layers) — 33/33 passing in sandbox, all credential-free
- [x] Sandbox-validated: `npm run typecheck`, `npm run build`, `npm run test` all clean (all 4 workspaces)
- [x] `adr/0009-capture-pipeline-job-architecture.md` written and indexed in `adr/README.md`
- [x] `AI_MEMORY/` and `BOOK/` updated (this step's own required documentation)
- [ ] **User action required:** run `backend/` and `worker/` together locally against a real Supabase project and a running Redis instance; confirm a created item's `status` actually flips to `"ready"` and the worker logs `"item processed"`. Exact commands in this step's delivered response.
- [ ] Once confirmed: update `PROJECT_STATE.md`'s Definition-of-Done checkboxes. Next step (separate, future): pick and implement the first real `PIPELINE_STAGES` entry.
