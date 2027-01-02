## Part 18.2 · Editable flashcards

The backend takes ownership from authentication. It reads the ready source, verifies each new or edited anchor and writes only against the same item version and deck revision. A second editor must reload after a conflicting save. Decks are private and follow files through Trash. [Guide](../docs/part18-2.md)

## Part 17.3 · Mobile controls and large libraries

The phone renders a bounded set of file buttons. The server still provides the full lightweight catalog, and a selected item loads its own body on demand. Large-catalog network cost remains a separate measurement. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

No new database writer is needed. The review reuses the authenticated save action for articles and notes, and the workspace-bound upload route for files. If the server cannot confirm the write, inspect the Library before enabling another attempt. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

The extension never receives account cookies. The same-origin web app checks its active session before sending a capture or screenshot to the existing API. A failed title write does not prompt a second save. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

The chat API validates a transient mode separately from saved preferences. Typed commands override the corresponding field. The clean question goes to retrieval. Invalid combinations stop before generation. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

The session proxy forwards validated get and save requests. The API derives the account from authentication. Inside the database a revision check prevents one tab from overwriting a newer preference. Reload the saved style after a conflict. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

The verified owner scopes every query. The server checks exact bucket, owner, UUID, allowed extension and expected byte count before returning private uploads. The UI never receives storage credentials or signed links. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

The action must identify two owned, current matches and include the comparison stamp. Recompute after locking project, collection and item state. A change to either record invalidates a pending decision. Keep both leaves the source rows intact. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

A per-move ticket rejects stale restores. During permanent deletion, validate ownership and the expected private file path, claim the entry, remove the object and finish. Retry interrupted deletions from Trash. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

A reference has a stable chat ID even if another chat shares the same title. Validate the owner, project, graph and current saved IDs again before committing. Save turn references without creating a permanent link. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

Two tabs can edit the same conversation. The server compares the reviewed snapshot with current state and rejects stale writes. A failed initial generation creates no empty session. The first successful exchange and its links commit together. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

Two clients can see the same empty collection. The first drop creates a link and gets a receipt. The second sees the link under the same database lock and gets a duplicate response. A later removal followed by a fresh add creates a different membership. Even if the user, collection and file IDs match, the previous receipt cannot undo the new membership. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

Two tabs may read version 6. The first save moves it to 7. The next save checks the locked row and returns 409. The UI keeps that draft visible so its author can copy the text before reloading. Background updates that alter either field or its stored suggestion also advance the version. [Guide](../docs/part15-6.md)

## Part 15.5 · Collections

A collection stores references through two junction tables. Each link must match the same owner on both ends. An authenticated command changes the entire batch in one PostgreSQL transaction. The database rejects foreign or missing IDs, and a repeated add is harmless. The reverse indexes make link cleanup efficient. Archiving retains links. Removing the original permanently also removes its links. [Guide](../docs/part15-5.md)

## Part 15 · Projects and subprojects

Two simultaneous reciprocal moves can create a cycle even if each passes an isolated check. The project writer obtains an owner-specific transaction lock before walking destination ancestors. A batch update checks its affected row count. A missing or foreign ID raises an error and rolls back the entire batch. Trash marks one node, which lets independently hidden branches retain their status across restoration. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

The authenticated proxy and API both validate the approved query. Public title search is encoded as a single query parameter. A DOI uses only the registry path. Transport has a fixed destination, a time budget and a streamed byte limit. The response parser discards remote URLs and rejects a mismatched identifier. An upstream outage is a different outcome from an empty result. The citation link uses the DOI resolver and opens only on a user click. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

A section begins at a recognized heading or the next group of five passages. An outline page contains twelve sections. Offsets use JavaScript UTF-16 units so slicing the original text reproduces the selected evidence, including emoji. Teaching rereads the source with the authenticated owner ID and compares its revision before selecting passages. Editing even one character invalidates an earlier revision. The shared study lock bounds simultaneous model calls within one API process. [Guide](../docs/part14-3.md)


# Volume 03 — Backend

> Status: **in progress**. This volume covers the API framework, routing,
> the service/data-access split, and how each endpoint gets built. Sections
> 3.1–3.4 below are the first entries, written alongside the first two real
> endpoints.

---

## 3.1 — Three Layers, Not One File

**Date:** July 20, 2026

Up to this point the backend had exactly one route, `GET /health`
(`backend/src/routes/health.ts`) — a single file, because there was nothing
to separate. It takes no input and touches no database, so there was no
routing logic to distinguish from business logic to distinguish from data
access.

`POST /items` and `GET /items` are the first endpoints that actually do
something: validate input, talk to a real table, and return real data. That's
exactly the point `CODING_STANDARDS.md`'s folder conventions were written
for — *"don't mix routing logic and business logic in one file"* — but until
now there was no code to demonstrate it against. This entry is that
demonstration.

The split, concretely:

```
backend/src/
├── routes/items.ts      # Fastify routing: HTTP in, HTTP out
├── services/items.ts     # business logic: what "creating an item" means
└── db/items.ts            # data access: how a row actually gets read/written
```

Each layer only knows about the layer directly below it. `routes/items.ts`
calls functions from `services/items.ts`; `services/items.ts` calls an
interface implemented in `db/items.ts`. Neither `routes/` nor `services/`
imports the Supabase client directly — only `db/items.ts` does.

## 3.2 — The Routing Layer: Validation, Then a Thin Handoff

`routes/items.ts` does exactly two jobs: validate the incoming request, and
translate whatever the service layer returns into an HTTP status code and
response body. Nothing in between.

Validation uses Fastify's built-in JSON Schema support rather than a
separate library like `zod`:

```ts
const createItemBodySchema = {
  type: "object",
  required: ["source_type", "text"],
  additionalProperties: false,
  properties: {
    source_type: { const: "text" },
    text: { type: "string", minLength: 1 },
  },
} as const;
```

Two things worth explaining about this schema specifically:

- `source_type: { const: "text" }` — not `enum: [...]` with the full list of
  future source types. This phase (Phase 0) only supports text captures;
  URL and file capture are Phase 1 work, once the extraction pipeline
  exists to actually do something with a URL or an uploaded file. Locking
  the schema to exactly `"text"` for now means a client that tries to send
  `source_type: "url"` gets an honest `400` today, instead of a `200` that
  silently does nothing with the URL.
- `additionalProperties: false` — a request with an unexpected field (say,
  `source_url` sent alongside `source_type: "text"`) is rejected outright.
  The alternative — silently ignoring fields the API doesn't understand yet
  — tends to hide bugs where a client *thinks* something was saved that
  wasn't.

Fastify validates the body against this schema before the route handler
ever runs, using the error handler already set up in `index.ts` — no new
error-handling code was needed for this step.

## 3.3 — The Service Layer: Business Logic, With a Trapdoor for Tests

`services/items.ts` is where "create an item" actually means something —
right now, that's mostly "take the validated input, decide what row to
insert." As the AI pipeline gets built in Phase 1, this is where tagging,
summarization, and embedding will eventually get triggered (as background
jobs — see `ARCHITECTURE.md` Section 7 — never inline here).

The interesting part of this layer isn't the logic itself (it's currently
quite small) — it's how it's structured to be testable:

```ts
export async function createItem(
  input: CreateItemInput,
  repo: ItemsRepository = itemsRepository
): Promise<CreateItemResult> { ... }
```

`repo` is a normal function parameter with a default value. In production,
nobody passes it — `createItem(input)` uses the real, Supabase-backed
`itemsRepository`. In a test, passing a fake object that matches the
`ItemsRepository` interface swaps out the real database entirely, with
nothing clever going on — just an ordinary argument.

This is the "dependency injection" pattern in about as small a form as it
comes: no framework, no decorators, no container — just "let the caller
decide which implementation to use, default to the real one." See
`CODING_STANDARDS.md` → Testability / Dependency Injection for the
convention this establishes for every future endpoint that touches the
database.

## 3.4 — The Data Access Layer: A Narrow Repository, and a Timing Trap

`db/items.ts` is the only file that knows `item` is a Postgres table with
particular columns. It exports an interface with exactly the two operations
the item routes need:

```ts
export interface ItemsRepository {
  insertItem(row: NewItemRow): Promise<DbResult<Item>>;
  listItems(): Promise<DbResult<Item[]>>;
}
```

Not the full Supabase client surface — just these two. That narrowness is
what makes writing a fake for tests trivial: a fake only has to implement
two small async functions, not reproduce Supabase's entire fluent query
builder.

**The timing trap this design avoids:** `db/supabase.ts` (written in the
previous session) throws an error the moment it's imported, if
`SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` aren't set. That's intentional —
better to fail loudly at startup than to make a mysterious null-pointer
error later. But it creates a problem for testing: if `db/items.ts` imported
`supabase.ts` the normal way, at the top of the file —

```ts
import { supabase } from "./supabase.js"; // DON'T — see below
```

— then *just importing* `db/items.ts` would throw, with no `.env` file
present. And since `routes/items.ts` imports `services/items.ts` imports
`db/items.ts`, and `index.ts` imports `routes/items.ts`, that throw would
propagate all the way up — breaking not just any new test, but the
*existing* `health.test.ts` too, the moment it imports `index.js`, since
`index.ts` now registers the items route alongside health.

The fix is the same one `verify-connection.ts` already used, for the same
underlying reason (see `PROJECT_STATE.md`'s Lessons Learned on ES module
import hoisting): import `supabase.ts` **dynamically, inside each method**,
not statically at the top of the file:

```ts
async insertItem(row) {
  const { supabase } = await import("./supabase.js");
  const { data, error } = await supabase.from("item").insert(row).select().single();
  return { data: (data as Item) ?? null, error: error?.message ?? null };
},
```

A dynamic `import()` only runs when the code around it actually executes —
so `supabase.ts`'s credential check only fires the moment a real database
call is about to happen, never just from loading the module graph. Combined
with the repository injection from Section 3.3 (tests never call the real
`itemsRepository` at all), the entire test suite runs — and passed, 12/12 —
with no `.env` file and no Supabase credentials present anywhere in the
sandbox that built this step.

## 3.5 — What's Next

Once `POST /items` and `GET /items` are confirmed against a real,
connected Supabase project (closing out Phase 0), Phase 1 begins: capture
UI, the extraction/OCR/transcription pipeline, and the AI tagging/summary
step — the first code in `worker/`, which so far has only a placeholder
entry point. That'll be Volume 03's next entries, alongside Volume 05 (AI
Pipeline) once that work starts.

## 3.6 — Two Processes, One Queue: What a Message Queue Actually Buys You

**Date:** August 8, 2026

Phase 0 closed with a confirmed, working `POST /items`. Phase 1 opens with
a question that sounds simple and isn't: once an item is saved, *something*
needs to extract its content, tag it, summarize it, and embed it — and
none of that can happen inside the same request that created the item.
PRD Section 15 says capture should be "the fastest action in the whole
app"; PRD Section 9 gives a processing budget of up to 60 seconds for a
10-minute video. Nothing that takes a minute belongs inside a
request-response cycle a user is sitting there waiting on.

The fix is to have two separate programs instead of one. `backend/`
(the Fastify API you already know) keeps doing exactly what it did before
— validate, insert, respond, fast. A *second* process, `worker/`, does the
slow part, on its own schedule, in its own time. The two don't talk to
each other directly (no HTTP calls between them, no shared memory) — they
communicate through Redis, using a library called BullMQ that turns Redis
into a durable to-do list: backend adds a note ("here's an item that needs
processing"); worker picks notes off that list one at a time and acts on
each.

This is what "queue" means here, concretely — not a queue Second Brain
built, but a proven pattern (job queue / message queue) that solves a
problem every system with slow background work eventually hits. What it
buys you, specifically:

- **The API stays fast no matter how slow processing gets.** Adding a note
  to a list takes milliseconds, regardless of whether the work described
  in that note takes one second or one minute.
- **Work survives a crash.** If `worker/` crashes mid-job, the job data is
  still sitting in Redis — it doesn't vanish with the crashed process's
  memory the way an in-memory queue would.
- **The two processes can fail independently.** If Redis is briefly down,
  `backend/` can still accept new items (see 3.7 for exactly how) — it's
  the enqueue *attempt* that fails, not item creation itself.

## 3.7 — The Producer Side: Enqueueing Without Blocking the Response

`backend/src/queue/item-processing.ts` is the *producer* — the half that
adds jobs to the queue, never processes them (hence the folder-tree note
in `ARCHITECTURE.md` Section 2: `backend/` does queue *production*, never
job *processing*). Structurally, it looks a lot like `db/items.ts`:

```ts
export interface ItemProcessingQueue {
  enqueueProcessItem(data: ProcessItemJobData): Promise<EnqueueResult>;
}
```

A narrow interface, a real BullMQ-backed implementation behind it, and —
this is the part worth pausing on — the exact same "lazy construction"
idea `db/supabase.ts` already established, applied to a new kind of
resource:

```ts
let cachedQueue: Queue<ProcessItemJobData> | null = null;

async function getQueue(): Promise<Queue<ProcessItemJobData>> {
  if (cachedQueue) return cachedQueue;
  const REDIS_URL = process.env.REDIS_URL;
  if (!REDIS_URL) { throw new Error("Missing REDIS_URL. ..."); }
  const connection = new IORedis(REDIS_URL, { maxRetriesPerRequest: null });
  cachedQueue = new Queue<ProcessItemJobData>(ITEM_PROCESSING_QUEUE, { connection, ... });
  return cachedQueue;
}
```

Why not just construct the `Queue` once, at the top of the file, the way
you might expect? Because that would mean merely *importing* this file —
which happens every time `services/items.ts` loads, which happens every
time the test suite loads `routes/items.ts` — tries to open a Redis
connection. `db/supabase.ts` already taught this lesson once (Section
3.4): a real backing service has to stay unconstructed until something
actually needs it, or the entire test suite quietly starts depending on
that service being available. `getQueue()` is that lesson applied again,
this time to Redis instead of Postgres — check for the env var, construct
lazily, cache the result so it's one connection per running process, not
one per request.

One thing genuinely new here, worth noticing precisely because it looks
almost the same as `insertItem`'s `{ data, error }` shape but isn't:
`services/items.ts`'s `createItem` calls the queue *after* the database
insert already succeeded —

```ts
const { data, error } = await repo.insertItem({ ... });
if (error || !data) { return { ok: false, error: ... }; }

const enqueueResult = await queue.enqueueProcessItem({ itemId: data.id, userId });
if (!enqueueResult.ok) {
  return { ok: true, item: data, enqueueError: enqueueResult.error };
}
return { ok: true, item: data };
```

— and if the enqueue fails, the function still returns `ok: true`. The
item is genuinely, safely created; only the "please process this" note
failed to get added to the list. PRD Section 9 is explicit that a
processing failure must never mean losing the raw captured item — and
"the queue was briefly unavailable" is exactly the kind of failure that
must never turn into "the user's paste vanished." `routes/items.ts` logs
`enqueueError` server-side (so it's not silently lost either) and still
returns `201` with the item. This is a small piece of code with a real
product requirement behind every line of it.

## 3.8 — The Consumer Side: A Pipeline With Zero Stages (For Now)

`worker/` is a *second, separate npm workspace* — not a folder inside
`backend/`, an entirely different `package.json`, its own `node_modules`
resolution, its own entrypoint that gets run as its own OS process
(`npm run dev --workspace=worker`, alongside, not instead of,
`npm run dev --workspace=backend`). That separation is what makes "the
API stays fast no matter how slow processing gets" (3.6) actually true —
if worker code lived inside the backend process, a stuck job could still
starve the event loop the API needs to answer requests on.

Because it's a separate package, `worker/` needed its own copy of two
things `backend/` already had: its own Supabase client
(`worker/src/db/supabase.ts` — same shape as `backend/src/db/supabase.ts`,
deliberately not imported from it) and its own `.env`-loading fix
(`worker/src/config/load-env.ts`, an exact mirror of
`backend/src/config/load-env.ts`, for the identical npm-workspace-cwd
reason Section 3.4's Volume 01 counterpart already covered). Why
duplicate ~40 lines twice instead of sharing one copy? Because `shared/`
— the one workspace both packages *do* depend on — is deliberately
types-only (no runtime code at all), specifically so that `backend/` and
`worker/` stay two genuinely independent, independently-deployable
programs. A shared runtime helper would be exactly the kind of coupling
that boundary exists to prevent. Two small files is a real cost, paid
once, in exchange for that independence staying true rather than aspirational.

The actual job-processing logic lives in its own file, deliberately
separate from the BullMQ wiring that invokes it:

```ts
// worker/src/jobs/process-item.ts
type Stage = (data: ProcessItemJobData) => Promise<void>;
const PIPELINE_STAGES: Stage[] = [];

export async function processItemJob(
  data: ProcessItemJobData,
  repo: ItemsRepository = itemsRepository
): Promise<ProcessItemResult> {
  try {
    for (const stage of PIPELINE_STAGES) {
      await stage(data);
    }
    const { error } = await repo.updateItemStatus(data.itemId, "ready");
    if (error) throw new Error(error);
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    try {
      await repo.updateItemStatus(data.itemId, "failed");
    } catch { /* best-effort — see the file's own comment */ }
    return { ok: false, error: message };
  }
}
```

Read that with fresh eyes and it looks almost too simple to be worth its
own file — there's *nothing in the loop*. That's the point, and it's
worth sitting with rather than rushing past: this function's entire job,
right now, is to prove the *lifecycle* works, with no actual content
processing yet. A job that reaches `processItemJob` always ends with the
item's `status` at `"ready"` or `"failed"` — never silently stuck at
`"processing"` because something threw before either write happened.
`PIPELINE_STAGES` being an empty array isn't a placeholder comment saying
"stuff goes here later" — it's a real, typed, already-wired extension
point. The very first time a real stage gets built (most likely text
extraction, per `PROJECT_STATE.md`'s Next Milestone), it becomes one line
— `PIPELINE_STAGES.push(extractContent)` — and every single line of the
orchestration around it (the loop, the try/catch, both status writes)
stays exactly as it is today, unchanged.

`worker/src/queue/item-processing.ts` is the thin wiring layer that
connects this function to a real, running BullMQ `Worker`:

```ts
const worker = new Worker<ProcessItemJobData>(
  ITEM_PROCESSING_QUEUE,
  async (job) => {
    const result = await processItemJob(job.data);
    if (!result.ok) throw new Error(result.error);
  },
  { connection, concurrency: 1 }
);
```

Throwing when `result.ok` is `false` looks almost redundant —
`processItemJob` already wrote `status: "failed"` to the database itself,
so why throw too? Because two different systems are keeping two different
kinds of records here, and both matter. The item's `status` column is
what the rest of *this app* reads (an eventual frontend, `GET /items`).
BullMQ's own job-failure bookkeeping — attempts used, `failedReason`, the
`"failed"` event this file also listens for — is what a future
retry/monitoring feature would build on, entirely separate from anything
in Postgres. Throwing is what tells BullMQ "this one didn't work," in
BullMQ's own vocabulary, on top of the item already recording that fact in
its own.

Notice, too, what's *not* tested here: `worker/src/queue/item-processing.ts`
itself — the file with the real `Worker` and the real Redis connection —
has no test file, on purpose, the same way `db/supabase.ts` never got one
either (Section 3.4). It's "real infrastructure wiring," not business
logic. `processItemJob`, the function that actually decides what happens,
is what's fully unit-tested (`jobs/process-item.test.ts`, three cases: the
happy path, a failure that falls back to marking the item failed, and —
worth having explicitly — a fallback write that *itself* throws, confirmed
not to mask the original error). The split between "thin wiring, untested"
and "real logic, thoroughly tested" is the same one `routes/items.ts` vs.
`services/items.ts` already drew in Sections 3.2–3.3; this is that same
idea, one layer further into a completely different part of the system.

## 3.9 — Why the Queue Name Lives in `shared/` as a Type, Not a Value

One detail easy to miss on a first read of either queue file:

```ts
const ITEM_PROCESSING_QUEUE: QueueName = "item-processing";
```

appears, verbatim, in *both* `backend/src/queue/item-processing.ts` and
`worker/src/queue/item-processing.ts` — two separate constants in two
separate files in two separate npm workspaces, that must contain the
exact same string, or BullMQ jobs get added to a queue nothing is
listening to, with no error, no warning — just an item that stays at
`status: "processing"` forever with an entirely mysterious cause.

The obvious fix is the one Section 3.8 just explained why this project
*doesn't* do: put one `export const ITEM_PROCESSING_QUEUE = "item-processing"`
in `shared/` and have both packages import the same value. That would
absolutely work, and it's what a lot of codebases do. This project's
`shared/` is deliberately types-only, though — no runtime exports, on
purpose — so instead, `shared/src/types/job.ts` exports a *type*, not a
value:

```ts
export type QueueName = "item-processing";
```

That's a TypeScript string literal type — not "any string," but *exactly*
this one string, at the type level. Each package still writes out its own
local `const`, but types it against `QueueName`. Try to typo it —
`"item-proccessing"`, an extra letter — in either file, and TypeScript
rejects it at compile time: the string you wrote isn't assignable to the
type `QueueName`, because that type only has one valid value. Two files,
two independent packages, zero shared runtime code, and a typo in either
one fails the build instead of failing silently in production three weeks
from now. That's the trade this project keeps making, over and over —
`db/auth.ts`'s repository interfaces, `services/auth.ts`'s error-reason
unions, and now this — lean on TypeScript's type system to make a whole
category of mistake impossible to write, rather than trusting two humans
(or two AI sessions) to keep two copies of a string in perfect sync by
memory.

## 3.10 — What's Deliberately Not Here Yet

Three things this session left open on purpose, not by oversight, each
already tracked in `AI_MEMORY/`:

- **No real processing stage.** `PIPELINE_STAGES` is empty. Every item
  currently reaches `"ready"` almost instantly, with no actual extraction,
  tagging, summary, or embedding having happened — see `API_SPEC.md`'s
  explicit warning not to mistake `"ready"` for "processed" until that
  changes.
- **No reconciliation sweep.** If a job is lost entirely — Redis restarts
  without persistence, or the worker crashes in the narrow window before
  BullMQ's own stalled-job detection kicks in — the item sits at
  `"processing"` forever, and nothing currently notices. `item_status_idx`
  (from the very first migration, Section 3.4's era) is already sitting
  there, unused for this purpose, waiting for that future sweep.
- **An untuned retry policy.** `attempts: 3` with exponential backoff is a
  reasonable-sounding default, not a measured one — there's no real stage
  yet whose actual failure modes (a rate-limited LLM call behaves nothing
  like a flaky network read) could have informed a better number.

None of these are hidden — each has its own paragraph in
`adr/0009-capture-pipeline-job-architecture.md`'s Consequences and
Tradeoffs sections, written at the same time as the code, not
retrofitted after the fact. The next real step, once a specific processing
stage gets picked, is Volume 05's first entry.

## Part 13.2D · Mobile startup and workspace actions

The API derives the owner from authentication and requests catalog pages of 200. Only the reader asks for full text. Deletion verifies the bucket and exact owner/item path before removal and checks the row again before erasing it. A failed storage operation preserves the row. If the database fails after object removal, verify the row and retry the same ID. A future durable cleanup queue could record pending paths and retries. Keep this separate from trash or undo. Worker writes update existing owned items and cannot reinsert a deleted item. [Installation and acceptance](../docs/part13-2d.md)

## Part 14.1 · Study one saved source

The server resolves ownership before it splits or selects any text. Store the returned revision alongside the visible passage numbers. If the source changes between opening the guide and choosing Explain, an old index may refer to a different passage. A revision mismatch returns 409 and asks the reader to refresh. Try the same item ID from a second test account and check for 404 before any model invocation.

## Part 14.2 · Selected-source chat

Filtering after a global top-five search can miss every selected source. Check the owner and readiness first, then rank over only the chosen IDs. Reject any missing or stale index. A previous question can resolve a reference only when the latest successful turn has the same selection and mode. The existing result column stores that restriction without altering historical sessions.
