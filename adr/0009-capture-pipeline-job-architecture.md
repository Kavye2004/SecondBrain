# ADR-0009: Capture Pipeline Job Architecture

## Status

Accepted

## Date

2026-08-08

## Context

`AI_MEMORY/ARCHITECTURE.md` Section 7 (Queue System) already confirmed the
technology — BullMQ, Redis-backed, workers live in `worker/` — as part of
the original stack decision, but explicitly deferred the concrete design:
"job names, retry policy, concurrency — to be filled in when the
processing pipeline is actually built (Phase 1)." PRD Section 10's "Flow
for a new capture" already sketches the shape at a product level: backend
creates a record at `status: "processing"`, enqueues a job, a worker
extracts content, calls an LLM for summary/tags, generates an embedding,
writes the results, and flips `status` to `"ready"`. PRD Section 9
additionally requires that failed processing "should not lose the raw
captured item — it should be retryable, not silently dropped."

What none of that settles is the actual job architecture: how many BullMQ
job types this needs, whether each processing stage (extraction, OCR,
transcription, tagging, embedding) becomes its own job or all run inside
one, how the two separate packages (`backend/`, which produces jobs, and
`worker/`, which consumes them) agree on what a job looks like without
directly depending on each other, and what happens to an item if
enqueueing — or processing — fails partway through. This step (the first
Phase 1 step, per `AI_MEMORY/TASK_CONTEXT.md`) builds none of the actual
processing stages yet (explicitly out of scope — extraction, OCR,
transcription, tagging, and embedding are all future steps); it builds the
infrastructure they'll all plug into. This ADR is that infrastructure's
design.

## Problem

How should a newly created item get from `status: "processing"` to
`status: "ready"` (or `"failed"`), given that the code doing the actual
processing doesn't exist yet — and how should backend and worker agree on
the shape of that work without becoming coupled to each other?

## Decision

**One queue, one job type, one job per item.** A single BullMQ queue
(`"item-processing"`) carries a single job type (`"process-item"`), with a
minimal payload (`{ itemId, userId }`). When Phase 1's real processing
stages (extraction, tagging, embedding, etc.) get built, each becomes an
ordinary async function appended to an ordered `PIPELINE_STAGES` array
inside the worker's job processor (`worker/src/jobs/process-item.ts`),
run in sequence within that same single job — not separate BullMQ jobs
chained together. `PIPELINE_STAGES` is empty as of this step.

**Backend produces, worker consumes, `shared/` holds only the types.**
`backend/src/queue/item-processing.ts` enqueues a job immediately after a
successful item insert (inside `services/items.ts`'s `createItem`).
`worker/src/queue/item-processing.ts` registers a BullMQ `Worker` that
consumes it. Both packages independently declare the same literal queue
name and job type string, each typed against `QueueName`/`JobType` from
`shared/src/types/job.ts` — `shared/` stays types-only (see Consequences).

**A queue failure never fails the capture.** If enqueueing fails after a
successful insert, `POST /items` still returns `201` with the created
item; the failure is logged server-side (`routes/items.ts`), not surfaced
to the client. The item is left at `status: "processing"` with no
automatic retry of the enqueue call itself.

**A processing failure is recorded, not thrown away.** If any stage (or,
right now, the single `status: "ready"` write with zero stages) throws,
the job processor marks the item `status: "failed"` before re-throwing, so
BullMQ's own job-failure bookkeeping (attempts used, `failedReason`) and
the item's own `status` column both reflect the failure independently.

## Alternatives Considered

### One BullMQ job per processing stage (BullMQ Flows / chained jobs)

Give each stage — extraction, tagging, embedding — its own queue and job
type, chained via BullMQ's `FlowProducer` (parent-child job dependencies),
so each stage can be retried, monitored, and scaled independently. This is
the more "correct" design for a pipeline with several genuinely
independent, potentially expensive stages, and may be worth revisiting
once those stages exist. Rejected for *this* step specifically because
there are zero real stages to design per-stage retry/isolation behavior
for yet — building Flow coordination now would mean guessing at
requirements from stages that don't exist, for a pipeline PRD Section 10
itself describes as one linear flow per item, not independently
schedulable steps. Revisit if a specific stage turns out to need isolated
retry behavior the others don't (e.g., transcription costing enough per
call that its own backoff/concurrency needs to differ sharply from a cheap
text-extraction stage).

### Synchronous processing inline in the `POST /items` request handler

Skip the queue entirely — extract, tag, and embed inside the same request
that creates the item, returning the fully-processed item directly.
Rejected outright: PRD Section 15's UI/UX Guidelines require capture to be
"the fastest action in the whole app," and PRD Section 9 sets a ~60-second
processing budget for something like a 10-minute video — nothing that
takes up to a minute belongs inside a request-response cycle a user is
waiting on. This is also already a settled decision, not a new one:
`ARCHITECTURE.md` Section 7 confirmed BullMQ specifically to avoid this.

### A generic, multi-purpose job type instead of one per queue/purpose

Use one BullMQ queue for everything (all future background work — not
just item processing but anything else the app might ever need
asynchronously) with a `type` field in the payload to distinguish job
kinds, rather than a queue specifically named `"item-processing"`.
Rejected: BullMQ queues are cheap to create, and a queue per *purpose*
(rather than per *stage*, per the first alternative above) keeps
concurrency, retry policy, and monitoring scoped to what actually shares
those characteristics. Nothing currently needs a second background-job
purpose; a second queue can be added the same way this one was, without
retrofitting a `type` discriminator into jobs already in flight.

### A runtime constant in `shared/` for the queue name, instead of a type

Export `export const ITEM_PROCESSING_QUEUE = "item-processing";` as an
actual value from `shared/`, imported by both backend and worker, so
there's exactly one string literal instead of two that must match.
Rejected: `shared/` is documented, consistently, as types-only
(`ARCHITECTURE.md` Section 2; `CODING_STANDARDS.md` Folder Conventions;
reinforced by [ADR-0006](0006-npm-workspaces.md)'s reasoning for why
cross-package coupling stays narrow). A single runtime export would be a
quiet, unflagged expansion of that boundary. The chosen alternative —
`QueueName`/`JobType` as string literal *types*, with each package
declaring its own local `const` typed against them — gets the same
drift-protection (a typo in either copy fails to typecheck) without
crossing that line. See `shared/src/types/job.ts`'s own comment for the
mechanics.

## Consequences

Every future processing stage (extraction, OCR, transcription, tagging,
embedding) has an exact, already-proven place to plug in:
`worker/src/jobs/process-item.ts`'s `PIPELINE_STAGES` array. Adding one
means writing an async function with the shape `(data: ProcessItemJobData)
=> Promise<void>` and pushing it onto that array — the orchestration
around it (the loop, the try/catch, the two `status` writes) does not need
to change. This is the concrete thing this step's "build the
infrastructure that allows those features later" requirement produces.

Backend and worker now both need their own Supabase client and their own
narrow items repository (`backend/src/db/items.ts` / `worker/src/db/items.ts`)
and their own copy of the env-loading fix (`config/load-env.ts` in both
packages) — this is deliberate duplication in service of
`PROJECT_PRINCIPLES.md`'s Modular Architecture ("each package should be
replaceable on its own"), not an oversight. A future session adding a
third package that needs the same env-loading fix should make the same
call, not reach for `shared/` to eliminate the duplication.

The two hardcoded queue-name/job-type strings (one in each package) must
stay in sync by convention plus the type-level guardrail described above —
there's no runtime check that they actually match beyond both compiling
against the same `shared/` types. If this ever becomes a real source of
bugs, revisit the "runtime constant in `shared/`" alternative above with
fresh eyes.

Nothing currently reconciles an item that gets stuck at `status:
"processing"` forever — because its job was lost (a Redis restart without
persistence, a worker crash between picking up a job and BullMQ's own
stalled-job detection kicking in) or because both the "ready" and the
fallback "failed" status writes failed in the same job run. `item_status_idx`
(`database/migrations/0001_create_item_table.sql`) exists and could support
a periodic sweep for exactly this ("find items stuck in `processing` older
than N minutes"), but no such sweep is built yet — see
`AI_MEMORY/DATABASE_SCHEMA.md`'s Known Limitations. This is a real,
currently-open gap, not a hidden one.

## Tradeoffs

**Benefits:**
- Adding a real processing stage later is a small, isolated change (one
  function, one array push) — no changes needed to queue registration,
  retry policy, or the backend producer at all.
- Backend and worker stay genuinely independent packages — neither
  imports the other's code, matching every other Modular Architecture
  boundary already established (frontend never touches the database,
  worker never serves HTTP).
- Fully unit-testable without live Redis or Supabase: `processItemJob`
  (the actual lifecycle logic) is tested in isolation with a fake
  repository, the same pattern already established for `services/items.ts`
  and `services/auth.ts`.

**Drawbacks:**
- A single job encompassing every future stage means a slow stage (say, a
  30-second transcription) blocks that item's later stages (tagging,
  embedding) from starting until it finishes, even though they're
  logically independent. Acceptable for a single-user MVP with no
  concurrent-processing pressure yet; the first alternative above (BullMQ
  Flows) is the documented escape hatch if this becomes a real bottleneck.
- No reconciliation sweep for stuck items (see Consequences) — a real,
  currently-accepted gap for this step's scope.
- Retry policy (`attempts: 3`, exponential backoff) is a guess, not a
  measurement — there's no real stage yet whose actual failure modes
  (rate limits, transient network errors, genuinely bad input) could
  inform a better-tuned policy. Deliberately conservative and
  boring rather than over-fit to failure modes that don't exist yet.

## Related ADRs

Builds on the BullMQ/Redis choice already made in
[ADR-0003](0003-fastify-backend.md)'s neighborhood decisions and
`AI_MEMORY/ARCHITECTURE.md` Section 7 (not itself a standalone ADR at the
time). Uses the same repository-pattern testability approach established
for [ADR-0008](0008-single-user-authentication.md) and
`AI_MEMORY/DECISIONS.md` Decision #11. Respects the `shared/`-is-types-only
boundary [ADR-0006](0006-npm-workspaces.md) depends on. None of these are
superseded by this ADR.

## References

- `AI_MEMORY/DECISIONS.md` Decision #13 (this ADR's companion log entry)
- `AI_MEMORY/ARCHITECTURE.md` Section 7 (Queue System, filled in by this
  step) and Section 2 (folder tree — `queue/`, `jobs/`)
- `AI_MEMORY/DATABASE_SCHEMA.md` (Known Limitations — the deferred
  reconciliation sweep)
- `PRD/second-brain-app-PRD.md` Section 9 (Non-Functional Requirements —
  retryability), Section 10 (System Architecture — the capture flow this
  implements)
- [BullMQ documentation](https://docs.bullmq.io/) — general reference for
  `Queue`/`Worker`, `defaultJobOptions`, and the `maxRetriesPerRequest:
  null` connection requirement this step's code depends on.
