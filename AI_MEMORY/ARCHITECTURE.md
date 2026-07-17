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

## 2. Proposed Folder Structure

```
Project/
├── src/
│   ├── backend/
│   └── frontend/
├── docs/
│   ├── PROJECT_STATE.md
│   ├── ARCHITECTURE.md          (this file)
│   ├── CODING_STANDARDS.md
│   ├── API_SPEC.md
│   ├── DATABASE_SCHEMA.md
│   ├── TASK_CONTEXT.md
│   ├── DECISIONS.md
│   ├── HANDOVER.md
│   └── CHANGELOG.md
├── BOOK/
│   ├── TABLE_OF_CONTENTS.md
│   ├── Volume-01-Foundation.md
│   ├── Volume-02-Frontend.md
│   ├── Volume-03-Backend.md
│   ├── Volume-04-Database.md
│   ├── Volume-05-AI-Pipeline.md
│   ├── Volume-06-RAG.md
│   ├── Volume-07-Authentication.md
│   ├── Volume-08-Deployment.md
│   ├── Volume-09-Debugging.md
│   └── Volume-10-Advanced-Topics.md
└── STEPS.md (or split into BOOK/ once it exceeds ~5000 lines)
```

Status: **proposed, not yet created on disk.** Confirm the stack (PRD Section 20) before scaffolding.

## 3. Component Hierarchy (frontend)
Not yet designed — fill in once Phase 1 (capture UI) begins.

## 4. Backend Architecture
Not yet designed — fill in once the stack is confirmed. Should cover: routing layer, service layer, data access layer, background worker separation.

## 5. Database Architecture
See `DATABASE_SCHEMA.md` for the entity model (Item, Embedding, Project, ChatSession, ChatMessage — as defined in PRD Section 11).

## 6. AI Pipeline
Capture → extraction (readability/OCR/transcription) → LLM tagging & summarization → embedding → vector store, as defined in PRD Sections 8.2 and 10. Fill in concrete model/provider choices here once `DECISIONS.md` locks them in.

## 7. Queue System
Not yet designed. PRD recommends BullMQ (Node) or Celery/RQ (Python) depending on backend language choice.

## 8. Authentication Flow
Not yet designed. MVP is single-user (PRD Section 4) — keep this simple; don't build multi-tenant auth prematurely.

## 9. API Flow / Deployment Architecture
See `API_SPEC.md` and PRD Section 13 for the initial endpoint list. Deployment architecture TBD (PRD suggests Vercel + Supabase + a small worker service).

## 10. Design Patterns Used
TBD — record patterns as they're introduced (e.g., repository pattern for data access, worker/queue pattern for async processing).

## 11. Reasons for Architectural Decisions
Don't duplicate here — every decision with its reasoning belongs in `DECISIONS.md`. This file describes *what* the architecture is; `DECISIONS.md` explains *why*.
