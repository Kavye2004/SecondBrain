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
├── backend/                 # Fastify API: routing, services, data access — no queue logic here
│   └── src/
│       ├── index.ts          # server entrypoint (buildServer + listen)
│       ├── routes/
│       ├── services/
│       ├── db/               # Supabase client, query helpers
│       └── plugins/          # Fastify plugins (auth, error handling, etc.)
├── worker/                   # BullMQ background workers: extraction, OCR, transcription, tagging, embedding
├── database/                 # SQL migrations (Supabase CLI), seed scripts
├── shared/                   # TypeScript types/interfaces shared between frontend, backend, worker
├── tests/                    # cross-cutting integration tests (unit tests live next to their code per CODING_STANDARDS.md)
├── assets/                   # static assets not served by the frontend build (logos, design source files)
└── docs/                     # human-facing docs (reserved, empty for now — not the assistant's memory)
```

`scripts/` (one-off dev/ops scripts — db reset, local seed data, etc.) is referenced in earlier planning but doesn't exist in the repository yet, with not even a placeholder — removed from the tree above rather than left as a stale entry. Add it (with a `.gitkeep` if it starts out empty) the first time an actual dev/ops script is written; until then this note is the only record of the intent.

`backend/src/services/` and `backend/src/plugins/` are shown above because they're where that code belongs per `CODING_STANDARDS.md` folder conventions, but neither has any files yet — `services/` gets its first real use once item CRUD is implemented, and `plugins/` once something (e.g. auth, or the current inline error handler in `index.ts`) actually gets extracted into a Fastify plugin.

## 3. Component Hierarchy (frontend)
Not yet designed — fill in once Phase 1 (capture UI) begins.

## 4. Backend Architecture
Not yet designed — fill in once the stack is confirmed. Should cover: routing layer, service layer, data access layer, background worker separation.

## 5. Database Architecture
See `DATABASE_SCHEMA.md` for the entity model (Item, Embedding, Project, ChatSession, ChatMessage — as defined in PRD Section 11).

## 6. AI Pipeline
Capture → extraction (readability/OCR/transcription) → LLM tagging & summarization → embedding → vector store, as defined in PRD Sections 8.2 and 10. Fill in concrete model/provider choices here once `DECISIONS.md` locks them in.

## 7. Queue System
**Confirmed: BullMQ** (Redis-backed), following from Decision #5 (Node/Fastify backend). Workers live in `worker/`, separate from `backend/` so the API process never blocks on processing — enqueue-and-return-instantly is required by CODING_STANDARDS.md's performance guideline. Concrete queue/job design (job names, retry policy, concurrency) to be filled in when the processing pipeline is actually built (Phase 1).

## 8. Authentication Flow
Not yet designed. MVP is single-user (PRD Section 4) — keep this simple; don't build multi-tenant auth prematurely.

## 9. API Flow / Deployment Architecture
See `API_SPEC.md` and PRD Section 13 for the initial endpoint list. **Confirmed:** Supabase hosts Postgres (+pgvector) + Auth + Object Storage (Decision #4). Frontend deployment target (Vercel) and worker hosting (Railway/Render/Fly.io) are deferred — not needed until Phase 1+ when there's something to deploy; Phase 0 runs entirely locally.

## 10. Design Patterns Used
TBD — record patterns as they're introduced (e.g., repository pattern for data access, worker/queue pattern for async processing).

## 11. Reasons for Architectural Decisions
Don't duplicate here — every decision with its reasoning belongs in `DECISIONS.md` (fast, chronological log) and, for decisions substantial enough to warrant one, a full standalone record in `adr/` (see `adr/README.md` for which decisions qualify). This file describes *what* the architecture is; `DECISIONS.md` and `adr/` explain *why*.
