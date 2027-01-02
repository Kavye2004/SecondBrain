## Part 18.2 · Editable flashcards

FlashDeck uses shared studyPassages and quizBank. The server verifies the original text, UTF-16 offset and cue before saving. The database compares the item version and deck revision under a row lock. Review state stays with the open reader. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

The shared quiz module consumes studyPassages, preserving UTF-16 offsets or existing video cue times. Sampling bounds the candidate bank. DocumentBody owns the current round. Closing the dialog preserves submitted answers until the reader unmounts. [Guide](../docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

Keep the lightweight catalog and lazy source fetches. Page the filtered, sorted data during rendering. Quick open uses absolute result indices. Large closed mobile drawers skip the tree. The connections view retains eight best matches with stable ties. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

A worker scoped to /share/ handles multipart navigation to /share/incoming. A random one-use fragment lets the top-level review claim the draft from memory. The worker stores no pages or offline queue. Manual capture works without it. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

An explicit toolbar gesture captures one HTTP(S) tab. A temporary record in extension session storage binds a nonce to the review tab for two minutes. The top-level /clip page claims it after account verification. Only a confirmed save calls the existing authenticated capture or upload paths. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

The composer and generation service use the same rule-based answerPlan. Automatic choice inspects the current question only. Generation remains evidence-bound. The browser handles recall practice locally. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

The composer reads account defaults via /style-data and the authenticated /chat/style API. The shared resolver combines a validated style snapshot and command prefix. Style stays outside retrieval and permissions. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

The browser requests an owner-scoped index on demand and fetches records sequentially through the session proxy and Fastify. Source bytes come from validated private bucket paths. The browser builds independent ZIP parts. No export job or public link is stored. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

A workspace-bound proxy forwards validated commands to authenticated Fastify. An owner-scoped SQL function computes candidates and returns at most two previews. Changes lock both rows and recompute the pair before any write. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

The authenticated frontend proxy and Fastify handler verify ownership. The 0026 RPC archives rows transactionally. Permanent deletion claims a ticket before a validated Storage unlink and finishes in a separate transaction. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

CollectionDrag targets a visible composer. usePrompt tracks ID and text range per draft, previews permissions without writing and cancels stale responses. Persistent context remains opt-in through the editor. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

CollectionDrag emits a review request. ContextEditor previews with authenticated server actions. A new draft stores identifiers in scoped session storage. For linked sends Fastify prepares owner-scoped context, retrieves evidence and commits in a second RPC. No transaction spans model generation. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

CollectionDrag listens for a movement threshold on marked sources and loads the board on demand. Navigation expansion uses temporary CSS and keeps the stored width and collapse preference. An overlay inside chat search keeps the modal responsive during drag. Release looks up the current target. Only a valid drop, explicit Create or Undo can mutate a membership. Events refresh open collection views. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

The editor loads on demand. The catalog still caps summary previews at 480 characters. The new RPC reads both complete fields, ownership state and a version without a transcript. Reader refreshes use a revision context. The effective fields remain on item for ordinary search and display. A manual change never requests inference or rewrites chunks and embeddings. [Guide](../docs/part15-6.md)

## Part 15.5 · Collections

Collections load on demand. The page joins existing Library metadata with membership IDs and owner-scoped chat titles from the new RPC. Selection stays in per-tab workspace state. No extra request is needed to open Library. Project identity, retrieval, saved answers and embeddings are unchanged. Collection lists currently return all membership links and chat labels for one owner. [Guide](../docs/part15-5.md)

## Part 15.0.1 · Sidebar Files and project explorer

Workspace owns the filtered catalog and selection. FileTree lives in the shared rail. The reader and Connections share the remaining space. Width preferences ignore old files values. Project creation always passes a null parent for a root and the clicked row ID for an inline child. Moving, filing and restoring use the existing commands. [Guide](../docs/part15-0-1.md)

## Part 15 · Projects and subprojects

Projects loads its own board on demand. The browser renders authorized nodes, assigned IDs and chat labels. Supabase functions serialize hierarchy changes per owner. The project search RPC intersects active descendants, ownership and current indexed passages before ranking. A second membership check under lock protects answer persistence. A chat’s display location is independent of its historical project stamp. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

The References tab scans loaded text and cue offsets in the browser. An approved query passes through Next and authenticated Fastify to the fixed Crossref HTTPS endpoint. It sends no item or user identifiers. Redirects are refused. One lookup per process can run at a time with a 1.1 second minimum start interval and one-minute cooldown after upstream throttling. Responses are limited to 1 MiB and 10 seconds. Only selected bibliographic fields return. No storage, embedding or model path consumes these records. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

The shared chapterPage scanner operates on saved text or cues. The API reconstructs the reading window from owner-scoped data and checks revision before teaching. Only the chosen passages reach loopback Ollama. The frontend resolves numeric references back to original offsets. Nothing is persisted by this workflow. [Guide](../docs/part14-3.md)

## Part 14.2.1 · Chat and workspace controls

The workspace mounts a sidebar slot. ChatPanel supplies Recent through a React portal, so list actions use the conversation state while history requests have their own pagination and cancellation guards. The browser document scrolls through messages. Panel distinguishes real backdrop clicks from inside gestures and dispatches a cancelable close request. [Guide](../docs/part14-2-1.md)

## Part 14.2 · Selected-source chat

The chat handler dispatches scoped requests before whole-library helpers. Owner and ready status are checked before embedding. Migration 0013 filters p_owner and p_ids before ranking. The model sees one passage per selected source. Independent review validates quotes and comparison coverage. Part 15 will authorize subtrees server-side. [Mac guide](../docs/part14-2.md) · [Part 15 hierarchy](../docs/part15-projects.md)

## Part 14.1 · Study one saved source

The lazy reader dialog calls a workspace-bound Next POST proxy. Fastify authenticates the bearer and filters the database by owner and source ID. The shared study module computes passages in memory. Only a selected passage reaches the optional loopback model. No changes to ingestion or the normal chat pipeline. [Guide](../docs/part14-1.md)

## Part 13.2E · Signature

AccountScene uses local SVG, shared theme controls and the existing account forms. PaneFrame measures the viewport after mount. Only numeric dimensions are written to sb:panes:v1. CSS breakpoints and pane-math.ts must agree. The offline preview uses its own storage keys and sample adapters. No API, worker or schema changes since 13.2D.1. [Current guide](../docs/part13-2e.md)

## Part 13.2D.1 · Daybreak

The reader and mobile file header use local SVG paths with CSS day and night colors. Typography and motion use the existing tab-scoped state. Topic prompts populate an editable draft without sending it. A separate temporary frontend uses mock services for the phone-test command. No schema beyond 0019. [Mac guide](../docs/daybreak.md)

## Part 13.1 · Local transcription

The local preview uses a bounded FFmpeg decoder and Whisper without storage, queues or enrichment. Web audio remains owner-scoped. No schema changes.

# ARCHITECTURE.md — Second Brain

> Complete architecture reference. Update whenever an architectural decision is made — cross-reference `DECISIONS.md` for the *why* behind each choice.

---

## 1. High-Level System Diagram

```
┌─────────────┐      ┌──────────────────┐      ┌───────────────────┐
│  Frontend    │─────▶│   API Backend     │─────▶│  Processing Queue  │
│ (Web/PWA)    │      │ (auth, CRUD,      │      │  (async workers)   │
│              │◀─────│  chat orchestr.)  │◀─────│                    │
└─────────────┘      └──────────────────┘      └───────────────────┘
                              │                          │
                 ┌────────────┼────────────┐      ┌──────┴───────┐
                 ▼            ▼            ▼      ▼              ▼
          ┌───────────┐ ┌───────────┐ ┌────────┐ ┌─────────┐ ┌──────────┐
          │ Postgres  │ │ Vector DB │ │ Object │ │Transcribe│ │  LLM API │
          │ (metadata)│ │(embeddings)│ │ Storage│ │ Service  │ │(chat/tag)│
          └───────────┘ └───────────┘ └────────┘ └─────────┘ └──────────┘
```

Full narrative walkthrough (capture flow, chat/RAG flow) lives in the PRD, Section 10 — don't duplicate it here; link to it and only restate parts that change during implementation.

## 2. Folder Structure

**Status: CONFIRMED (July 18, 2026); tree re-verified against the actual repository (July 20, 2026 — see `CHANGELOG.md`).** Supersedes the earlier `src/backend` + `src/frontend` + `docs/`-as-memory proposal. The repo already had top-level service folders scaffolded (`.gitkeep` only) before the stack decision — that layout is adopted as-is because it already matches the PRD's Section 10 architecture (frontend / API backend / processing queue as distinct components) better than the original proposal did. `docs/` is reserved for human-facing/product documentation, separate from `AI_MEMORY/` (this assistant's working memory).

```
SecondBrain/
├── .meta/                  # governance: how an AI assistant and the developer work together (not the product) — see .meta/README.md
│   ├── README.md
│   ├── CLAUDE_WORKFLOW.md
│   └── PROJECT_PRINCIPLES.md
├── AI_MEMORY/              # this assistant's working memory (source of truth for "where things stand")
│   ├── PROJECT_STATE.md
│   ├── ARCHITECTURE.md          (this file)
│   ├── CODING_STANDARDS.md
│   ├── API_SPEC.md
│   ├── DATABASE_SCHEMA.md
│   ├── TASK_CONTEXT.md
│   ├── DECISIONS.md
│   ├── HANDOVER.md
│   └── CHANGELOG.md
├── PRD/
│   └── second-brain-app-PRD.md
├── adr/                    # Architecture Decision Records — the full write-up for decisions substantial enough to warrant one; see adr/README.md
│   ├── README.md
│   ├── TEMPLATE.md
│   ├── 0001-use-monorepo.md
│   ├── 0002-api-first-architecture.md
│   ├── 0003-fastify-backend.md
│   ├── 0004-nextjs-frontend.md
│   ├── 0005-typescript-everywhere.md
│   ├── 0006-npm-workspaces.md
│   └── 0007-documentation-driven-development.md
├── BOOK/                   # the STEPS.md textbook, one volume per topic
│   ├── TABLE_OF_CONTENTS.md
│   └── Volume_01_Foundation.md, Volume_02_Frontend.md, ... (underscore-separated, written incrementally)
├── frontend/                # Next.js app (App Router) + Tailwind + PWA manifest
├── backend/                 # Fastify API: routing, services, data access, queue *production* — no job processing here
│   └── src/
│       ├── index.ts          # server entrypoint (buildServer + listen)
│       ├── config/            # load-env.ts (repo-root .env resolution, npm-workspace-cwd-safe)
│       ├── routes/
│       ├── services/
│       ├── db/               # Supabase client, query helpers
│       ├── plugins/          # Fastify plugins (auth, error handling, etc.)
│       └── queue/             # BullMQ *producer* — enqueues jobs, never processes them (Decision #13)
├── worker/                   # BullMQ background workers: extraction, OCR, transcription, tagging, embedding
│   └── src/
│       ├── index.ts          # worker entrypoint (starts the BullMQ Worker, graceful shutdown)
│       ├── config/            # load-env.ts — worker's own copy, same fix as backend's, see Section 7
│       ├── db/               # worker's own Supabase client + narrow items repository (status + content + extraction updates)
│       ├── extraction/         # article/URL content extraction (extraction/article-extractor.ts) — see Section 6
│       ├── llm/               # AI provider integration (llm/client.ts) — see Section 6
│       ├── queue/             # BullMQ *consumer* — registers the Worker, wires jobs/ as the processor
│       └── jobs/               # the actual per-job business logic — this is what's unit-tested
│           ├── process-item.ts   # orchestration: runs PIPELINE_STAGES in order, handles success/failure
│           ├── types.ts          # the Stage type, split out to avoid a circular import with stages/
│           └── stages/            # one file per pipeline stage (e.g. generate-summary-and-tags.ts)
├── database/                 # SQL migrations (Supabase CLI), seed scripts
├── shared/                   # TypeScript types/interfaces shared between frontend, backend, worker — types only, no runtime code (Decision #13)
├── tests/                    # cross-cutting integration tests (unit tests live next to their code per CODING_STANDARDS.md)
├── assets/                   # static assets not served by the frontend build (logos, design source files)
└── docs/                     # human-facing docs (reserved, empty for now — not the assistant's memory)
```

`scripts/` (one-off dev/ops scripts — db reset, local seed data, etc.) is referenced in earlier planning but doesn't exist in the repository yet, with not even a placeholder — removed from the tree above rather than left as a stale entry. Add it (with a `.gitkeep` if it starts out empty) the first time an actual dev/ops script is written; until then this note is the only record of the intent.

`backend/src/services/`, `backend/src/plugins/`, and `backend/src/queue/` all now have real files (items/auth business logic, the auth preHandler, and the item-processing queue producer, respectively) — the original note here (explaining why these appeared in the tree while still empty) no longer applies and has been removed as part of this update, rather than left describing a state that's no longer true.

## 3. Component Hierarchy (frontend)
Not yet designed — fill in once Phase 1 (capture UI) begins.

## 4. Backend Architecture
Not yet designed — fill in once the stack is confirmed. Should cover: routing layer, service layer, data access layer, background worker separation.

## 5. Database Architecture
See `DATABASE_SCHEMA.md` for the entity model (Item, Embedding, Project, ChatSession, ChatMessage — as defined in PRD Section 11).

## 6. AI Pipeline
Capture → extraction (readability/OCR/transcription) → LLM tagging & summarization → embedding → vector store, as defined in PRD Sections 8.2 and 10.

**Article (URL) extraction: confirmed and implemented (Decision #15; full reasoning in `adr/0011-readability-extraction-for-article-capture.md`).** The second real `PIPELINE_STAGES` entry, `worker/src/jobs/stages/extract-article-text.ts`, runs *before* the tagging stage. For every item with `source_type: "article"`, it fetches `source_url` and hands the HTML to Mozilla's Readability library (paired with `jsdom`, `worker/src/extraction/article-extractor.ts`) to produce clean article text and a title, written to `item.extracted_text`/`item.title`. No-ops for every other source type. **Not implemented:** JavaScript-rendered pages (plain `fetch` only sees the initial HTML response — see the ADR's Tradeoffs), OCR, transcription.

**LLM tagging & summarization: confirmed and implemented, OPTIONAL as of Decision #16 (full reasoning in `adr/0010-llm-provider-for-tagging-and-summarization.md` and Decision #14; the optionality itself in Decision #16).** The first real `PIPELINE_STAGES` entry (`worker/src/jobs/stages/generate-summary-and-tags.ts`) calls the Anthropic Messages API directly over HTTP (`worker/src/llm/client.ts`, no SDK dependency) to generate FR-11(a)/(b)'s summary and tags for every item with `extracted_text` — **but only if `LLM_API_KEY` is configured.** `LLMClient.isConfigured()` is checked first, before anything else in the stage; if it's `false`, the stage logs one line and returns immediately — no item fetch, no LLM call, no write, no throw. The item still reaches `status: "ready"` with `summary`/`tags` left in their existing empty/null state; `title`/`extracted_text` (from extraction, when applicable) are unaffected. This means article extraction and the rest of the capture pipeline work completely independently of having any LLM credentials at all — a deliberate design choice for a developer who may not have funded API access for an extended period. When `LLM_API_KEY` *is* set, behavior is unchanged from before: default model `claude-haiku-4-5-20251001`, overridable via `LLM_MODEL`, input truncated to 12,000 characters (cost control, PRD Section 17), and a call that fails for any other reason (bad key, rate limit, malformed response) still throws and still fails the item — only an *absent* key is treated as "nothing to do here," not any other kind of failure. FR-11(c) (suggested category/project) is **not implemented** — no `project` table exists yet (Phase 2, PRD Section 16) — and no title is generated for text items (not requested by FR-11; article items do get a title, from the extraction stage above, not this one). This stage required **no changes at all** to accommodate article capture — it already no-ops until `extracted_text` is non-empty, which is exactly what the extraction stage now fills in for article items.

**OCR, transcription, embedding: still not built.** Each remains a future `PIPELINE_STAGES` entry, per PRD Section 8.2, following the same template these two stages establish (a real extractor/client interface with a real implementation and an injectable fake, plus a stage file that no-ops for source types it doesn't handle).

## 7. Queue System
**Confirmed and implemented (Decision #13; full reasoning in `adr/0009-capture-pipeline-job-architecture.md`).** BullMQ (Redis-backed), following from Decision #5 (Node/Fastify backend). Workers live in `worker/`, separate from `backend/`, so the API process never blocks on processing — enqueue-and-return-instantly, per PRD Section 15's capture-must-feel-instant guideline.

**One queue, one job type, one job per item:**
```
Queue name:  "item-processing"   (QueueName, shared/src/types/job.ts)
Job type:    "process-item"       (JobType, shared/src/types/job.ts)
Job payload: { itemId: string; userId: string }   (ProcessItemJobData)
```

```
backend/src/services/items.ts (createItem)
        │  insert succeeds
        ▼
backend/src/queue/item-processing.ts
        │  queue.add("process-item", { itemId, userId })
        ▼
        Redis ("item-processing" queue)
        ▼
worker/src/queue/item-processing.ts
        │  BullMQ Worker picks up the job
        ▼
worker/src/jobs/process-item.ts (processItemJob)
        │  runs PIPELINE_STAGES in order (one real stage today — see Section 6)
        ▼
        item.status = "ready"  (or "failed", if any stage/write throws)
```

**Where a future stage plugs in:** `worker/src/jobs/process-item.ts`'s `PIPELINE_STAGES` array, now with two real entries — `extractArticleText` (Section 6; runs first, since `generateSummaryAndTags` depends on its output for article items) and `generateSummaryAndTags` (Section 6; runs second) — added exactly as this section originally anticipated: an ordinary async function, in its own file under `jobs/stages/`, pushed onto the array, with no change to the orchestration loop around it, and no change to the *other* stage either — `generateSummaryAndTags` didn't need to know extraction existed to compose correctly with it. OCR, transcription, and embedding remain future entries.

`processItemJob` also takes an optional third `stages` parameter, defaulted to `PIPELINE_STAGES` — added in the same step as the first real stage, so `process-item.test.ts` can test the orchestration loop itself (ordering, failure handling) against fake stages, independent of whatever a real stage's own real dependencies (a live LLM API, a live database) would do. Each real stage is unit-tested separately, against its own fakes — see `worker/src/jobs/stages/generate-summary-and-tags.test.ts`.

**Reliability (PRD Section 9 — "should be retryable, not silently dropped"):** an enqueue failure never fails the item's creation (`POST /items` still returns `201`; see `API_SPEC.md`). A processing failure sets `item.status = "failed"` and is separately recorded as a failed job by BullMQ itself (`attempts: 3`, exponential backoff — see the ADR's Tradeoffs for why this is a conservative, untested-against-real-failure-modes default). Not yet built: a reconciliation sweep for items that get stuck at `status: "processing"` because their job was lost entirely — see `DATABASE_SCHEMA.md`'s Known Limitations.

**Package independence:** `backend/` and `worker/` do not import each other's code. Each has its own Supabase client (`db/supabase.ts`) and its own copy of the repo-root `.env` loading fix (`config/load-env.ts`) — deliberate duplication, not an oversight; see the ADR's Consequences.

## 8. Authentication Flow
**Confirmed** (Decision #12; full reasoning in `adr/0008-single-user-authentication.md`). Supabase Auth, bearer tokens, verified server-side — no JWT secret, no session cookies, no backend-owned login endpoint.

```
Client                          This backend                    Supabase Auth
  |                                   |                                |
  | 1. sign in directly against      |                                |
  |    Supabase (dashboard today;    |                                |
  |    supabase-js from the          |                                |
  |    frontend once Phase 1 exists) |                                |
  |---------------------------------------------------------------->  |
  |                                   |                                |
  |                    <---- access_token (JWT) --------------------- |
  |                                   |                                |
  | 2. POST/GET /items                |                                |
  |    Authorization: Bearer <token> |                                |
  |---------------------------------->|                                |
  |                                   | 3. supabase.auth.getUser(token)|
  |                                   |------------------------------->|
  |                                   |     <---- { id, email } -------|
  |                                   |                                |
  |                                   | 4. request.user = { id, email }|
  |                                   |    route handler runs,         |
  |                                   |    scoped to request.user.id   |
  |    <---- 200/201 + JSON ----------|                                |
```

If step 1 is skipped (no header) or step 3 fails (invalid/expired token, or
the account doesn't match `AUTH_ALLOWED_EMAIL` when that's set), step 4
never happens — the client gets `401 UNAUTHORIZED` before any route handler
or database query runs.

**Layering** (mirrors items — see Decision #11 and Section 10, below):
- `backend/src/db/auth.ts` — the only file that calls
  `supabase.auth.getUser()`. Exposes one narrow method, `verifyToken`.
- `backend/src/services/auth.ts` — bearer-token extraction plus the
  single-user allowlist check (`AUTH_ALLOWED_EMAIL`). No Fastify types here.
- `backend/src/plugins/auth.ts` — the Fastify-facing preHandler
  (`createAuthPreHandler`) that routes register. Sets `request.user` or
  replies 401. This is the file `ARCHITECTURE.md` Section 2 and
  [ADR-0003](../adr/0003-fastify-backend.md) both anticipated when they
  described `plugins/` as being for "auth, error handling, etc." once
  something actually landed there.

**Protected today:** `POST /items`, `GET /items` (both via
`preHandler: authenticate` in `routes/items.ts`). **Not protected, and
shouldn't be:** `GET /health` — a liveness check that itself requires
credentials defeats its own purpose.

**Getting a token without a frontend yet** (Phase 0 has no login UI):
either the Supabase dashboard (Authentication → Users), or a direct call to
Supabase's own `/auth/v1/token?grant_type=password` endpoint. See this
step's Manual Tests in `AI_MEMORY/HANDOVER.md` for exact commands.

## 9. API Flow / Deployment Architecture
See `API_SPEC.md` and PRD Section 13 for the initial endpoint list. **Confirmed:** Supabase hosts Postgres (+pgvector) + Auth + Object Storage (Decision #4). Frontend deployment target (Vercel) and worker hosting (Railway/Render/Fly.io) are deferred — not needed until Phase 1+ when there's something to deploy; Phase 0 runs entirely locally.

## 10. Design Patterns Used

**Repository pattern** (Decision #11) — every backend feature that touches
the database splits into three layers: `db/` (a narrow repository
interface plus a real Supabase-backed implementation, with `supabase.ts`
imported dynamically inside each method rather than statically at the top
of the file), `services/` (business logic, with the repository injected as
a parameter that defaults to the real one), and `routes/` (thin Fastify
routing, with the service functions injected the same way as a plugin
option). First introduced for items (`db/items.ts` / `services/items.ts` /
`routes/items.ts`); auth follows the identical shape (`db/auth.ts` /
`services/auth.ts` / `plugins/auth.ts`). The payoff: every layer above the
real Supabase call can be unit-tested with a plain fake object — no live
database, no experimental Node mocking flags — which is what lets
`npm test` stay fast and credential-free per `CODING_STANDARDS.md`'s
Testing Standards.

**Fastify preHandler for cross-cutting route concerns** — authentication
is implemented as an injectable `preHandler` (`plugins/auth.ts`'s
`createAuthPreHandler`), not as route-handler-body logic repeated in every
protected route. Any future cross-cutting concern that needs to run before
a handler and can short-circuit the response (rate limiting, request
logging enrichment) fits the same shape.

Worker/queue pattern for async processing: not yet introduced (Phase 1,
per Section 7 above).

## 11. Reasons for Architectural Decisions
Don't duplicate here — every decision with its reasoning belongs in `DECISIONS.md` (fast, chronological log) and, for decisions substantial enough to warrant one, a full standalone record in `adr/` (see `adr/README.md` for which decisions qualify). This file describes *what* the architecture is; `DECISIONS.md` and `adr/` explain *why*.

## Workspace routing · Part 9.4

The root layout owns theme initialization. The signed-in route group owns the library load, shared workspace and persistent panels. Next links and browser history select pages. The proxy refreshes cookies and overwrites the incoming path header. Sign-in validates the destination on the server. Item links resolve only against the authenticated library. Saved chats use the existing owner-scoped messages endpoint. Revalidate the shared layout after capture and title edits. See [routes and live checks](../docs/part9-4.md).

## Part 10 · Graph rendering

KnowledgeMap combines the current library with paginated authenticated citation data. The directory also includes uncited items. constellation.ts chooses a bounded subgraph and calculates coordinates. StarMap projects those points into SVG lines and HTML nodes. The camera changes the projection without re-running the simulation. A flat radial view and ordinary buttons offer alternate navigation. Presentation state stays in memory. No new API or schema.

## Part 11 · Semantic links

On map load or refresh, Fastify sends the authenticated owner ID to source_relationships. PostgreSQL computes a bounded reciprocal neighbour graph. The shared parser validates and strips extra fields at API and frontend boundaries. React intersects pairs with loaded ready items and recomputes groups locally. Suggestions never enter chat evidence or the citation history.

## Part 12

The worker builds overlapping passages locally. A single transaction replaces a document's vectors only when its owner and text hash still match. Search and chat rank the best passage per eligible source. The map continues to use item vectors. See [the runbook](../docs/part12.md).

## Part 12.1A

Next Server Actions handle credentials and sessions. Fastify owns private handle resolution and verified profile claims. Supabase Auth remains authoritative. Only the colocated servers share SB_ACCOUNT_SECRET. Browser clients receive neither that secret nor the service role key. The local attempt limit is per process.

## 12.1A · Login checks

Account mode checks confirmed email and the password authentication method before approving the session. Signup and recovery still require codes. Fastify tracks pending requests for five minutes and checks the approved session ID after Supabase validates each token. See [Mac checks](../docs/account-checks.md).

## 12.1B · Google

Next holds a five-minute HTTP-only challenge cookie. Google receives the SHA-256 digest. One Fastify process consumes the original challenge once. Supabase verifies the signed token. The backend checks the returned Google subject, confirmed email and session owner before registering web_login. No application-level merge or new table. See [setup and verification](../docs/google-signin.md).

## 12.1C.1 · GitHub

Each GitHub flow owns a Supabase SDK PKCE verifier. A single-use cookie references the attempt. After exchange, match the numeric GitHub subject and verified primary email before recording the Supabase session in web_login. No database change. [Guide](../docs/github-signin.md)

## 12.1C.2 · Microsoft

GitHub and Microsoft use separate instances of the PKCE flow store. Microsoft verifies the active UserInfo subject against the Azure identity and requires a matching confirmed email before inserting web_login. No new schema. [Guide](../docs/microsoft-signin.md)

## Part 13.2 · Video uploads

Video shares the capture queue and audio extraction stage. Owner paths are checked before download and playback. Server-side signed URLs stay behind the authenticated stream. Search uses extracted_text.

## Part 13.2D · Mobile startup and workspace actions

Next reads the catalog through loopback Fastify. A workspace scope guards detail reads and mutations when an account changes. The browser aborts stale body and filter requests. Map code loads separately. The SSR shell lists recent titles and links before hydration. The sample lives only under scripts/preview with no backdoor in normal authentication. [Installation and acceptance](../docs/part13-2d.md)
