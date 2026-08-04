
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
