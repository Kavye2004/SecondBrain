## Part 18.2 · Editable flashcards

Volumes 2, 3 and 5 explain the flashcard editor, private decks and how suggestions and source checks work. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

Volumes 2 and 5 cover the quiz screen, exact-answer checks and evidence links. See the Part 18 roadmap for later study tools. [Guide](../docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

Volumes 2 and 3 cover accessible navigation, the empty Share correction and what changed for large libraries. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

Volumes 2, 3 and 5 cover the phone review, account check and existing ingestion path. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

Volumes 2, 3 and 5 explain the browser review, signed-in save and Teach evidence retry. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

Volumes 2, 3 and 5 cover the mode picker, command validation, evidence checks and recall practice. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

Volumes 2, 3 and 5 cover the Chat controls, account storage and how command precedence works. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

Volumes 02, 03 and 05 cover the export dialog, workspace data and portable search vectors. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

Volumes 02, 03 and 05 cover comparison controls, reversible choices and how matches are found. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

See Volume 02 for recovery controls, Volume 03 for safe removal and Volume 05 for search restoration. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

Volumes 02, 03 and 05 cover direct title insertion, one-message context and grounded retrieval. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

See Volume 02 for the combine dialog, Volume 03 for transaction boundaries and Volume 05 for context sampling. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

Volume 02 covers dragging from search, the reader and navigation. Volume 03 explains why Undo is tied to a specific membership. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

See volume 02 for editing, volume 03 for concurrent saves and volume 05 for AI protection. [Guide](../docs/part15-6.md)

## Part 15.5 · Collections

Volumes 02 and 03 explain the new browser and storage model for collections. [Guide](../docs/part15-5.md)

## Part 15.0.1 · Sidebar Files and project explorer

Volume 02 covers the shared sidebar, inline subprojects, keyboard controls and mobile drawer. [Guide](../docs/part15-0-1.md)

## Part 15 · Projects and subprojects

[Volume 02](Volume_02_Frontend.md) covers folder navigation. [Volume 03](Volume_03_Backend.md) covers transactional moves. [Volume 05](Volume_05_AI_Pipeline.md) explains project retrieval. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

[Volume 02](Volume_02_Frontend.md) covers local quote navigation and approval. [Volume 03](Volume_03_Backend.md) describes reference lookup boundaries. [Volume 05](Volume_05_AI_Pipeline.md) explains evidence IDs and what a citation can establish. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

[Volume 02](Volume_02_Frontend.md) covers reader navigation and export. [Volume 03](Volume_03_Backend.md) explains source windows and stale reads. [Volume 05](Volume_05_AI_Pipeline.md) covers referenced lessons and constrained comparison review. [Guide](../docs/part14-3.md)

## Part 14.2.1 · Chat and workspace controls

Volume 02 covers Chat navigation, dialogs and the right pane. Volume 05 covers the comparison test. Next is 14.3, then nested projects in Part 15. [Guide](../docs/part14-2-1.md)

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
- [Volume 02 — Frontend](Volume_02_Frontend.md)
- 2.1 Capture, filtering, search and chat
- 2.2 React state and search recall
- 2.3 Saved conversations and citations
- 2.4 Code walkthrough
- 2.5 Demo and viva questions
- 2.6 Debugging session expiry, reloads, overlapping citations and PDF contents
- 2.7 Conversation identity, titles and history
- 2.8 From saved answers to a brain map
- 2.9 Development roots, chat sequencing and titles
- 2.10 Responsive workspace and private view state
- 2.11 Explorer and related sources
- 2.12 Dusk, motion and keyboard navigation
- 2.13 Persistent themes and shared layouts
- 2.14 Multipage navigation and private deep links
- 2.15 From saved citations to a 3D map
- 2.16 Finding related sources without changing the evidence
- 2.17 Verified accounts and private profiles
- 2.18 Matching a username and verifying a session
- 2.19 Google sign-in and account ownership
- 2.20 GitHub sign-in and redirect handling
- 2.21 Microsoft and provider-specific identity checks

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
*(in progress — started August 12, 2026)*
- 5.1 The First Stage, and Why It Isn't Extraction
- 5.2 What FR-11 Actually Asks For — and What This Chapter Deliberately Skips
- 5.3 A Narrow Interface for "Ask an LLM Something"
- 5.4 Why This Client Skips the SDK
- 5.5 Getting Structured Data Out of a Model That Talks in Prose
- 5.6 Retries and the Cost of Doing Something Twice
- 5.7 A Bug That Was Hiding in Plain Sight
- 5.8 What This Sets Up, and What's Deliberately Left Undone
- 5.9 The Second Stage Arrives, and the First One Doesn't Notice
- 5.10 Why Extraction Needed a Real Library, and the LLM Client Didn't
- 5.11 A Test That Contradicted Its Own Assumption
- 5.12 Two Kinds of "No Network," and Why Both Matter Here
- 5.13 A Second Bug, Found the Same Way the First One Was
- 5.14 The Bug Was Older Than This Chapter
- 5.15 What This Sets Up, and What's Deliberately Left Undone
- 5.16 Why the model missed a definition
- 5.17 Generalization and grounding
- 5.18 Does the answer supply the requested fact?
- 5.19 Multiple questions and evidence
- 5.20 Evidence review and comparison coverage
- 5.21 When the system knows enough to calculate
- 5.22 When a shorter reviewer response costs accuracy
- 5.23 Finding evidence beyond the opening page
- 5.24 Why a passing evaluation can miss a live question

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

**Status:** Volumes 01, 02, 03, and 05 are in progress; Volume 07 is complete (see above). Volumes 04, 06, 08–10 are still empty skeletons, to be written as their respective phases begin. See `AI_MEMORY/TASK_CONTEXT.md` for the current task.

- [Part 12.1D · Profile editing](../docs/profile-edit.md)

- [Part 13.1 · Local speech and subtitle export](../docs/part13-1.md)

## Part 13.2 · Video uploads

[Video ingestion and timestamped transcripts](../docs/part13-2.md) · Volume 05.

## Part 13.2D · Mobile startup and workspace actions

Volumes 02, 03 and 07 cover the new workspace, server reads and phone sign-in. Volume 05 explains why stored bodies still support search. [Installation and acceptance](../docs/part13-2d.md)

## Part 13.2D.1 · Daybreak

Volume 02 covers the reader controls, illustrated themes and phone verification. [Mac guide](../docs/daybreak.md)

## Part 13.2E · Signature

[Volume 02](Volume_02_Frontend.md#part-132e--signature) explains the account artwork, pane sizing and responsive controls. [Current guide](../docs/part13-2e.md)

## Part 14.1 · Study one saved source

Volumes 02, 03 and 05 cover the study reader, owner checks and local explanation validation. [Guide](../docs/part14-1.md)

## Part 14.2 · Selected-source chat

Volumes 02, 03 and 05 describe source selection, authorization and evidence review. [Project hierarchy plan](../docs/part15-projects.md)
