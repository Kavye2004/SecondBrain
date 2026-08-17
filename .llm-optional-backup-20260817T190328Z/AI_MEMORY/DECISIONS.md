# DECISIONS.md — Second Brain

> Every architectural, technical, or implementation decision, logged permanently. Never delete an entry — if a decision is reversed, add a new entry that supersedes it and link back.

---

### Decision #1 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Build as a web app (Next.js + PWA) for MVP rather than a native macOS app.
**Reason:** Cross-device access (desktop + mobile browser) with a single codebase; fastest path to a usable MVP.
**Alternatives considered:** Native SwiftUI app (leverages existing Swift experience from the Neko desktop-pet project).
**Tradeoffs:** Loses native desktop polish and offline-first feel; gains reach across devices without separate builds.
**Resolved:** PRD Section 20, Question 1 — confirmed explicitly by user before Phase 0 scaffolding.

---

### Decision #2 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Use PostgreSQL with the `pgvector` extension for embeddings, instead of a standalone vector database.
**Reason:** One database to operate instead of two; Supabase bundles Postgres + pgvector + auth + storage, which is a large shortcut for a solo project.
**Alternatives considered:** Pinecone, Weaviate, Chroma (dedicated vector DBs).
**Tradeoffs:** pgvector is less specialized/scalable at very large volumes than a dedicated vector DB, but that ceiling is far beyond personal-project scale.

---

### Decision #3 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Use hosted APIs (Claude/GPT for chat+tagging, Whisper API for transcription) rather than self-hosting models.
**Reason:** Far faster to ship an MVP; no GPU/infra management.
**Alternatives considered:** Self-hosted Whisper, local LLM inference.
**Tradeoffs:** Ongoing per-call API cost instead of upfront infra complexity — acceptable at personal-project usage volume; revisit if usage scales up.

---

### Decision #4 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Use Supabase as the combined Postgres + Auth + Object Storage provider.
**Reason:** Reduces infrastructure setup to almost nothing for a solo developer; all three pieces (DB, auth, file storage) come from one provider with one dashboard.
**Alternatives considered:** Separate Postgres host + S3 bucket + custom auth (e.g., NextAuth/Clerk).
**Tradeoffs:** Some vendor lock-in — mitigated by the PRD's explicit data-export requirement (FR-23), which keeps the user's data portable regardless of provider.

---

### Decision #5 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Backend in Node.js using Fastify.
**Reason:** Single language across frontend (Next.js) and backend reduces context-switching for a solo developer; Fastify over Express for built-in schema validation and better default performance on I/O-heavy routes (file uploads, streaming chat responses).
**Alternatives considered:** Python + FastAPI (PRD's other suggested path — would pair naturally with Python-based OCR/transcription tooling).
**Tradeoffs:** Node-based OCR/audio libraries are less mature than Python's; where needed (e.g., Whisper), we'll call hosted APIs over HTTP rather than in-process Python libraries, which sidesteps this entirely since Decision #3 already commits to hosted transcription/LLM APIs, not local model libraries.
**Note:** This closes a gap — PRD Section 12 presented this as an open fork but no Decision entry previously existed for it.
**See also:** [`adr/0003-fastify-backend.md`](../adr/0003-fastify-backend.md) — full ADR with alternatives (Express, Koa, NestJS, Hono) and consequences, added July 19, 2026.

### Decision #6 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Single-user auth for MVP; no multi-tenant support.
**Reason:** Already explicit in PRD Section 4 ("design for a single user") and Section 7.4 (multi-user explicitly out of scope). Logged here formally per PRD Section 20, Question 3.
**Alternatives considered:** N/A — PRD scope already settled this.
**Tradeoffs:** None new; auth can stay simple (email/password or magic link) rather than building tenant isolation prematurely.

### Decision #7 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** MVP stays generic; no GATE CSE-specific features (auto-quizzes, study-guide generation) until V3.
**Reason:** Already explicit in PRD Section 7.1 (MVP scope has no exam-prep-specific features) vs. Section 7.3 (flashcards/study guides listed as V3 stretch). Logged here formally per PRD Section 20, Question 4.
**Alternatives considered:** N/A — PRD scope already settled this.
**Tradeoffs:** None new.

### Decision #8 — Status: **CONFIRMED (July 18, 2026)**
**Decision:** Use native npm workspaces (no Turborepo/pnpm/Nx) to link `frontend/`, `backend/`, `worker/`, `shared/` in one monorepo.
**Reason:** npm ≥7 already supports workspaces with zero extra tooling — one `npm install` at the root installs and links all four packages, and `shared/`'s TypeScript types become importable from the others as `@second-brain/shared` without publishing anything. Adding Turborepo/Nx on top would be solving a build-caching/parallelization problem this project doesn't have yet at 4 packages and one developer.
**Alternatives considered:** pnpm workspaces (faster installs, stricter dependency isolation), Turborepo (task caching/orchestration), separate repos per service (rejected — too much overhead for a solo project).
**Tradeoffs:** npm installs are slower than pnpm's at larger scale, and there's no build caching — both irrelevant at this project's current size. Revisit if `npm install` or CI build times become annoying.
**See also:** this entry combined two decisions later split into their own full ADRs — [`adr/0001-use-monorepo.md`](../adr/0001-use-monorepo.md) (monorepo vs. polyrepo) and [`adr/0006-npm-workspaces.md`](../adr/0006-npm-workspaces.md) (npm workspaces vs. pnpm/Turborepo/Nx/Lerna), added July 19, 2026.

---

### Decision #9 — Status: **CONFIRMED (July 19, 2026)**
**Decision:** Hand-written, sequentially-numbered raw SQL files (`database/migrations/NNNN_description.sql`), applied manually via the Supabase SQL Editor or `psql`. No ORM or migration framework (Prisma, Drizzle, node-pg-migrate).
**Reason:** At one table (`item`, growing to five total per `DATABASE_SCHEMA.md`) and one developer, an ORM's main value — generated migrations, a query builder, type-safe schema sync — isn't worth its setup cost and abstraction-layer weight yet. Raw SQL is also the most direct way to use Postgres-specific features this project already depends on (pgvector's `vector` type, `text[]` arrays, `check` constraints) without fighting an ORM's dialect support.
**Alternatives considered:** Prisma (strong TypeScript integration, but pgvector support has historically been awkward), Drizzle (lighter than Prisma, decent pgvector support via `drizzle-orm/pg-core`), Supabase CLI-managed migrations (`supabase migration new` — considered, but adds a CLI dependency for zero benefit over a plain `.sql` file at this scale).
**Tradeoffs:** No auto-generated types from the schema (the `shared/` TypeScript types are maintained by hand, kept in sync manually — already true since Decision #8) and no built-in migration-tracking table (rollback/history is just "which numbered files have been run," tracked by convention, not tooling). Revisit if the schema grows enough that manual sync becomes error-prone.

---

### Decision #10 — Status: **CONFIRMED (July 19, 2026)**
**Decision:** Maintain a dedicated `adr/` folder (Architecture Decision Records, Nygard-style, one file per decision) alongside this file, for decisions substantial enough to deserve a full standalone record. This file (`DECISIONS.md`) keeps its existing role unchanged — the fast, chronological, append-only log every decision gets written to the moment it's made.
**Reason:** This file is optimized for speed and chronology, not depth — each entry is a paragraph, which is exactly right for logging a decision quickly but doesn't leave room for a full alternatives-and-consequences treatment. Several existing entries (#1, #5, #8) are decisions consequential enough that a future reader — human or AI, with zero session context — would benefit from the fuller record: every real alternative considered, concrete future implications, an explicit benefits/drawbacks ledger. `adr/` exists for exactly those decisions, without changing how or where a decision gets logged the moment it's made.
**Alternatives considered:** Expanding this file's entry format to include alternatives/consequences/tradeoffs for every decision (rejected — would slow down logging routine decisions that don't need that depth, working against this file's actual purpose); replacing this file with `adr/` entirely (rejected — most decisions logged here genuinely don't need a full ADR, and a chronological single-file log has its own value that per-decision files don't replace, namely seeing the whole decision history in one place, in order).
**Tradeoffs:** Two places now hold decision reasoning instead of one — mitigated by cross-referencing: entries here that have a full ADR link to it (see Decisions #5 and #8, above), and every ADR links back to its originating entry here where one exists (see each ADR's References section). Not every future decision needs both; a `DECISIONS.md` entry is the default, and it graduates to a full ADR only when `adr/README.md`'s criteria are met.
**See also:** `adr/README.md` for the full system (numbering, lifecycle, writing style) and `adr/0007-documentation-driven-development.md` for how this fits into the project's broader documentation approach.

---

*(Add new entries below as real decisions are made during Phase 0 onward. Every entry should follow the same format: Decision, Reason, Alternatives Considered, Tradeoffs, Status.)*

---

### Decision #11 — Status: **CONFIRMED (July 20, 2026)**
**Decision:** For every backend endpoint that touches the database, split code into `db/` (narrow repository interface + real Supabase-backed implementation, `supabase.ts` imported dynamically per-call not statically), `services/` (business logic, repository injected as a defaulted parameter), and `routes/` (thin Fastify routing, service functions injected as a defaulted plugin option). Validate request bodies with Fastify's built-in JSON Schema (`schema.body`), not a separate library.
**Reason:** `CODING_STANDARDS.md`'s Testing Standards (and `CLAUDE_WORKFLOW.md` Section 10) require every backend endpoint to have an automated happy-path and failure-path test that doesn't depend on live infrastructure. `backend/src/db/supabase.ts` throws at import time if Supabase credentials aren't set, and — because of how ES module static imports are hoisted (the same lesson already logged in `PROJECT_STATE.md`'s Lessons Learned from the `verify:db` bug) — any file that statically imports it will propagate that throw to anything that imports *that* file, including `index.ts` and therefore every test that imports `index.ts` (which would have broken the pre-existing `health.test.ts`, not just new tests). Dynamic-importing `supabase.ts` only inside actual data-access method bodies, plus injectable repository/service parameters at each layer above it, makes the whole chain testable with plain fake objects — no live DB, no experimental Node module-mocking flags, no new dependency.
**Alternatives considered:** Node's `--experimental-test-module-mocks` (`mock.module()`) to fake the `supabase.ts` import directly — rejected, adds an experimental flag to the test script for something the constructor-injection approach solves without one. A dedicated validation library (zod/joi) for request bodies — rejected for now per the Dependency Policy (smaller/more boring choice); Fastify's built-in schema validation already covers this endpoint's needs. Testing only against a real (perhaps local/dockerized) Postgres instance — rejected as a default; would work but makes the test suite depend on infrastructure this project doesn't otherwise require to run `npm test`, and CLAUDE_WORKFLOW Section 10 treats live-DB-dependent tests as the developer's manual-test responsibility, not the automated suite's job.
**Tradeoffs:** More files per endpoint (three, not one) and a bit of interface boilerplate (the repository interface, the injectable-deps plumbing) compared to just calling `supabase` directly from a route handler. Accepted because it's the same shape for every future data-touching endpoint (a pattern paid for once, reused every time) and keeps `npm test` fast and credential-free. Revisit if a future endpoint's data access genuinely doesn't fit this shape (e.g., something needing a raw transaction across multiple tables) — don't force the pattern where it doesn't apply.

---

### Decision #12 — Status: **CONFIRMED (August 6, 2026)**
**Decision:** Authenticate every protected backend route with a Supabase Auth JWT sent as an `Authorization: Bearer <token>` header, verified server-side via `supabase.auth.getUser(token)` — no JWT secret, no `jsonwebtoken` dependency, no session cookies. The backend does not expose its own login endpoint; the developer authenticates directly against Supabase (dashboard or Supabase's own `/auth/v1/token` REST endpoint today, `supabase-js` from the frontend once Phase 1 exists) and passes the resulting access token straight through. `POST /items` and `GET /items` both require it; `GET /health` does not and should not. `item.user_id` is now set on every insert (from the verified token, never the request body) and `GET /items` is scoped to it. Single-user enforcement (Decision #6) gets a second, application-level layer on top of the primary control (disabling public sign-ups on the Supabase project): an optional `AUTH_ALLOWED_EMAIL` env var that, when set, rejects any otherwise-valid token whose account doesn't match.
**Reason:** Decision #4 already committed to Supabase specifically to avoid standing up a separate auth system; `supabase.auth.getUser()` is the officially supported way to verify a Supabase-issued token server-side without also managing the project's JWT signing secret as a second thing to keep in `.env` and rotate. Decision #6 and PRD Section 4 already scoped auth down to "simple email/password... not a full multi-tenant system" — PRD Section 13's API surface never lists a `/auth/*` route, so a backend login proxy would be building a second path into the same flow the frontend will eventually use directly, for a capability Phase 0 doesn't need yet.
**Alternatives considered:** Full treatment — including a backend login proxy, local JWT verification, cookie-based sessions, and dashboard-only single-user enforcement with no code-level check — is in `adr/0008-single-user-authentication.md`, written as a full ADR because this decision meets `adr/README.md`'s criteria (expensive to reverse, forecloses/unlocks Phase 1's frontend auth approach, and overrides the "just build a login endpoint" default in a way a future reader would reasonably ask about).
**Tradeoffs:** One extra network round-trip to Supabase's Auth server per protected request versus local signature verification — accepted at this project's current scale. `AUTH_ALLOWED_EMAIL` fails open (any valid Supabase Auth user in the project is accepted) if left unset, so it's documented prominently rather than made mandatory. The database column `item.user_id` stays nullable for now — tightening it to `not null references auth.users(id)` is a deliberately deferred follow-up migration (tracked in `AI_MEMORY/TASK_CONTEXT.md`), not part of this decision, since it requires an actual `auth.users` row to reference and a call on what to do with any pre-auth rows.
**See also:** `adr/0008-single-user-authentication.md` for the full alternatives-and-consequences treatment; `AI_MEMORY/API_SPEC.md` and `.env.example` for the concrete mechanics.

---

### Decision #13 — Status: **CONFIRMED (August 8, 2026)**
**Decision:** One BullMQ queue (`"item-processing"`), one job type (`"process-item"`), one job per item — not one job per processing stage. `POST /items` enqueues a job immediately after a successful insert (`backend/src/queue/item-processing.ts`); `worker/` consumes it and runs an ordered, currently-empty `PIPELINE_STAGES` array (`worker/src/jobs/process-item.ts`) that future stages (extraction, tagging, embedding) get appended to one at a time. A queue failure never fails the capture — `POST /items` still returns `201` even if enqueueing fails, logged server-side, never client-facing (PRD Section 9: never lose the raw captured item). A processing failure sets `item.status = "failed"` before the job itself is recorded as failed by BullMQ. The queue name and job type are string literal *types* in `shared/` (`QueueName`, `JobType`), not runtime values — each package declares its own local `const` typed against them, keeping `shared/` types-only while still getting compile-time protection against the two copies drifting apart.
**Reason:** `ARCHITECTURE.md` Section 7 already committed to BullMQ/Redis; this decision is the concrete design that section explicitly deferred ("job names, retry policy, concurrency — to be filled in when the processing pipeline is actually built"). PRD Section 10 describes one linear per-item flow, not independently schedulable stages, and this is the first Phase 1 step — zero real processing stages exist yet, so a single generic job that stages can be added to later is the smaller, more reversible choice than designing per-stage retry/isolation policy for stages that don't exist.
**Alternatives considered:** Full treatment — including BullMQ Flows/per-stage jobs, synchronous inline processing, a multi-purpose shared queue, and a runtime constant in `shared/` instead of a type — is in `adr/0009-capture-pipeline-job-architecture.md`, written as a full ADR because every future Phase 1 processing stage builds directly on this shape (forecloses/unlocks future work) and a future reader would reasonably ask why stages aren't each their own job.
**Tradeoffs:** A single job means a slow future stage blocks that item's later stages from starting, even though they're logically independent — acceptable for a single-user MVP, with BullMQ Flows as the documented escape hatch if it becomes a real bottleneck. Retry policy (`attempts: 3`, exponential backoff) is a conservative guess, not a measurement — no real stage exists yet to have informed a better-tuned policy. No reconciliation sweep exists yet for items stuck at `status: "processing"` if a job is lost entirely (Redis restart, worker crash before BullMQ's stalled-job detection) — a real, currently-open gap, not a hidden one; `item_status_idx` already exists to support one when it's built.
**See also:** `adr/0009-capture-pipeline-job-architecture.md` for the full alternatives-and-consequences treatment; `AI_MEMORY/ARCHITECTURE.md` Section 7 and `AI_MEMORY/DATABASE_SCHEMA.md` Known Limitations for the concrete mechanics.

---

### Decision #14 — Status: **CONFIRMED (August 12, 2026)**
**Decision:** The first real `PIPELINE_STAGES` entry (`worker/src/jobs/stages/generate-summary-and-tags.ts`) calls the Anthropic Messages API directly over HTTP (`fetch`, no `@anthropic-ai/sdk` dependency) to generate FR-11(a)/(b)'s 2-3 sentence summary and 3-6 tags for every item. Model defaults to `claude-haiku-4-5-20251001`, overridable via a new optional `LLM_MODEL` env var. Input text is truncated to 12,000 characters before being sent, as a deliberately simple cost-control measure. FR-11(c) (suggested category/project) is explicitly not implemented — `project` doesn't exist as a table yet (Phase 2, PRD Section 16) — and no title is generated (FR-11 doesn't ask for one; FR-1's title extraction is specific to URL captures, which `POST /items` doesn't accept yet).
**Reason:** Decision #3 had already settled on "hosted LLM APIs (Claude/GPT for chat+tagging)" in general without picking one; this is where that gets made concrete for the first time, and — since the chat/RAG feature (PRD Section 10) will need its own LLM calls later — the pattern set here (direct HTTP, injectable `LLMClient` interface, env-var-driven model selection) is likely to be reused rather than reconsidered from scratch.
**Alternatives considered:** Full treatment — including the `@anthropic-ai/sdk` package, OpenAI's API, and a larger default model — is in `adr/0010-llm-provider-for-tagging-and-summarization.md`, written as a full ADR because this decision sets a pattern future AI features (chat, embeddings) will likely follow (forecloses/unlocks future work) and a future reader would reasonably ask why there's no SDK dependency for this.
**Tradeoffs:** No SDK means hand-rolling request/response shapes and error handling that `@anthropic-ai/sdk` would otherwise provide (streaming, retries, typed responses) — acceptable for one single-shot JSON-in/JSON-out call, revisit if a future stage needs streaming or multi-turn conversation (chat almost certainly will). A retry on this stage (BullMQ's `attempts: 3`) re-calls the LLM and re-bills unless the item already has a `summary` — handled with a cheap idempotency check (skip if `item.summary` is already set) rather than more robust per-stage checkpointing, which doesn't exist yet.
**See also:** `adr/0010-llm-provider-for-tagging-and-summarization.md` for the full alternatives-and-consequences treatment; `AI_MEMORY/ARCHITECTURE.md` Section 6 and `.env.example` for the concrete mechanics.

---

### Decision #15 — Status: **CONFIRMED (August 15, 2026)**
**Decision:** Article (URL) capture — FR-1/FR-7 — is implemented as `POST /items`'s second accepted request shape (`{ source_type: "article", source_url }`, alongside the original `{ source_type: "text", text }`) plus a second real `PIPELINE_STAGES` entry, `worker/src/jobs/stages/extract-article-text.ts`, running *before* the existing tagging stage. Extraction uses Mozilla's own Readability library paired with `jsdom` (two new `worker/` dependencies — `@mozilla/readability`, `jsdom`), fetched via the same plain `fetch` the LLM client already uses, with a 5,000,000-character HTML size cap and an http/https-only protocol check. No database migration was needed — `source_type: 'article'` and `source_url` have been valid since the original `item` table migration. `generateSummaryAndTags` required no changes at all — it already no-ops until `extracted_text` is non-empty, and extraction simply fills that field in.
**Reason:** This is the next Phase 1 milestone per the project's own documentation, not an inferred one — `API_SPEC.md` explicitly said "URL/file capture is Phase 1," the DB schema already anticipated `'article'` as a `source_type`, and PRD Section 10's documented capture flow places extraction inside the worker as a distinct step, matching the existing `PIPELINE_STAGES` extension point exactly.
**Alternatives considered:** Full treatment — including hand-rolled HTML stripping, alternative readability libraries, a hosted extraction API, and headless-browser rendering — is in `adr/0011-readability-extraction-for-article-capture.md`, written as a full ADR because the dependency choice (a real parsing library, breaking `adr/0010`'s "no new dependency" precedent) needs its own justification and because every future non-text source type will follow this same template.
**A pre-existing bug found and fixed in the course of this work, not part of the article-capture feature itself:** Fastify's default ajv option `removeAdditional: true` was silently stripping fields `additionalProperties: false` was supposed to reject, rather than returning 400 — true since Phase 0's original text-only schema, never previously exercised by a request that would expose it. Fixed with `removeAdditional: false` in `backend/src/index.ts` (and the test suite's equivalent instantiation); verified directly with and without the fix before applying it. Full account: `AI_MEMORY/CHANGELOG.md`.
**Tradeoffs:** No JavaScript rendering — pages whose readable content is built client-side won't extract well from a plain `fetch` of the initial HTML; a real, currently-open gap, not silently accepted as fine. Minimal SSRF posture (protocol allowlist only, no private/loopback IP-range defense) — reasonable for a single-user tool fetching only URLs its one authenticated user submitted, a real gap if that threat model ever changes. `jsdom` is a comparatively heavy dependency for what it's used for, accepted because it's Readability's own documented pairing.
**See also:** `adr/0011-readability-extraction-for-article-capture.md` for the full alternatives-and-consequences treatment; `AI_MEMORY/ARCHITECTURE.md` Section 6 and `AI_MEMORY/DATABASE_SCHEMA.md` Known Limitations for the concrete mechanics.
