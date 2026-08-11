# Second Brain — The Complete Build Book

> Table of Contents. Each volume should read like a chapter of a software engineering textbook: numbered sections, diagrams, summaries, and revision notes — not just a changelog. Link every chapter here as it's written; nothing gets added to a volume without a corresponding entry here.

---

## Volume 01 — Foundation
*(in progress — started July 18, 2026)*
- 1.1 The Decision Gate: Why We Stopped Before Writing Code
- 1.2 Platform: Web App (Next.js + PWA) vs. Native macOS App
- 1.3 Backend Language: Node.js (Fastify) vs. Python (FastAPI)
- 1.4 Database & Infra: Supabase (Postgres + pgvector + Auth + Storage)
- 1.5 Confirmed Stack Summary
- 1.6 (reserved)
- 1.7 Scaffolding the Repo (npm workspaces, what got built, 3 real bugs caught and fixed)
- 1.8 Connecting to a Database: Supabase, Migrations, and pgvector
- 1.9 Writing Decisions Down Properly: The ADR System
- 1.10 What's Next → *(addressed July 20, 2026 — see addendum; detail moved to Volume 03)*

## Volume 02 — Frontend
*(not yet written)*
Planned: Next.js fundamentals, component architecture, the capture UI, the chat UI, state management choices.

## Volume 03 — Backend
*(in progress — started July 20, 2026)*
- 3.1 Three Layers, Not One File
- 3.2 The Routing Layer: Validation, Then a Thin Handoff
- 3.3 The Service Layer: Business Logic, With a Trapdoor for Tests
- 3.4 The Data Access Layer: A Narrow Repository, and a Timing Trap
- 3.5 What's Next
- 3.6 Two Processes, One Queue: What a Message Queue Actually Buys You
- 3.7 The Producer Side: Enqueueing Without Blocking the Response
- 3.8 The Consumer Side: A Pipeline With Zero Stages (For Now)
- 3.9 Why the Queue Name Lives in `shared/` as a Type, Not a Value
- 3.10 What's Deliberately Not Here Yet

## Volume 04 — Database
*(not yet written)*
Planned: relational modeling fundamentals, migrations, the `Item` table, indexes, and later pgvector fundamentals.

## Volume 05 — AI Pipeline
*(not yet written)*
Planned: text extraction, OCR, transcription (Whisper), summarization/tagging prompts, cost considerations.

## Volume 06 — RAG (Retrieval-Augmented Generation)
*(not yet written)*
Planned: embeddings from first principles, cosine similarity, chunking strategy, retrieval, grounding, citation attachment, hallucination prevention.

## Volume 07 — Authentication
*(written in one session — August 6, 2026)*
- 7.1 Sessions vs. Tokens: Why This Backend Needs Neither of the "Usual" Answers
- 7.2 What Actually Happens When a Token Gets Checked
- 7.3 The Same Three Layers, Applied to a New Problem
- 7.4 Protecting a Route: The `preHandler` Pattern
- 7.5 Single-User, For Real: Two Layers, Not One
- 7.6 What This Sets Up, and What's Deliberately Left Undone

## Volume 08 — Deployment
*(not yet written)*
Planned: environment variables and secrets, Docker fundamentals, hosting choices, CI/CD basics.

## Volume 09 — Debugging
*(not yet written)*
Planned: a running log of real bugs hit during the build, root cause, fix, and prevention — filled in organically, not written in advance.

## Volume 10 — Advanced Topics
*(not yet written)*
Planned: whatever V2/V3 features get built (browser extension, video ingestion, canvas view, study-guide generation) once MVP is stable.

---

**Status:** Volumes 01 and 03 are in progress; Volume 07 is complete (see above). Volumes 02, 04–06, 08–10 are still empty skeletons, to be written as their respective phases begin. See `AI_MEMORY/TASK_CONTEXT.md` for the current task.
