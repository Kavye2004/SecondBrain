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

---

### Decision #9 — Status: **CONFIRMED (July 19, 2026)**
**Decision:** Hand-written, sequentially-numbered raw SQL files (`database/migrations/NNNN_description.sql`), applied manually via the Supabase SQL Editor or `psql`. No ORM or migration framework (Prisma, Drizzle, node-pg-migrate).
**Reason:** At one table (`item`, growing to five total per `DATABASE_SCHEMA.md`) and one developer, an ORM's main value — generated migrations, a query builder, type-safe schema sync — isn't worth its setup cost and abstraction-layer weight yet. Raw SQL is also the most direct way to use Postgres-specific features this project already depends on (pgvector's `vector` type, `text[]` arrays, `check` constraints) without fighting an ORM's dialect support.
**Alternatives considered:** Prisma (strong TypeScript integration, but pgvector support has historically been awkward), Drizzle (lighter than Prisma, decent pgvector support via `drizzle-orm/pg-core`), Supabase CLI-managed migrations (`supabase migration new` — considered, but adds a CLI dependency for zero benefit over a plain `.sql` file at this scale).
**Tradeoffs:** No auto-generated types from the schema (the `shared/` TypeScript types are maintained by hand, kept in sync manually — already true since Decision #8) and no built-in migration-tracking table (rollback/history is just "which numbered files have been run," tracked by convention, not tooling). Revisit if the schema grows enough that manual sync becomes error-prone.

---

*(Add new entries below as real decisions are made during Phase 0 onward. Every entry should follow the same format: Decision, Reason, Alternatives Considered, Tradeoffs, Status.)*
