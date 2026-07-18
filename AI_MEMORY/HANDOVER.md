# HANDOVER.md — Second Brain

> If a future conversation starts with zero chat history, this file (plus PROJECT_STATE.md, ARCHITECTURE.md, TASK_CONTEXT.md, DECISIONS.md) should be enough to pick up exactly where things left off. Overwrite this at the end of every session.

---

**Current milestone:** Phase 0 — Project Setup (not yet started)

**Current feature:** Project initialization

**Current architecture:** Proposed only — see `ARCHITECTURE.md`. Nothing built yet.

**Files modified recently:** `AI_MEMORY/DECISIONS.md`, `AI_MEMORY/ARCHITECTURE.md`, `AI_MEMORY/PROJECT_STATE.md`, `AI_MEMORY/TASK_CONTEXT.md`, `AI_MEMORY/CHANGELOG.md`, `BOOK/TABLE_OF_CONTENTS.md`, `BOOK/Volume-01-Foundation.md` (July 18, 2026) — stack decisions confirmed and logged, no application code yet.

**Current TODO:**
1. ~~Answer PRD Section 20 open questions → log answers in `DECISIONS.md`~~ ✅ Done July 18, 2026 — see Decisions #1–#7.
2. Scaffold repo per `ARCHITECTURE.md` (Next.js frontend, Fastify backend, BullMQ worker, Supabase-backed database)
3. Set up database, create `Item` table
4. Build `POST /items` + `GET /items` (text-only, no AI pipeline yet)
5. Continue `BOOK/Volume-01-Foundation.md` documenting every step above

**Known Bugs:** None (nothing built yet).

**Next exact step:** Scaffold the repo — create `package.json`/workspace config, install confirmed dependencies (Next.js, Fastify, Supabase client, BullMQ), and create the folder structure now locked in `ARCHITECTURE.md` Section 2.

**Commands to run:** None yet.

**Current branch:** `main` (assumed default — the working zip export doesn't carry `.git` metadata, so confirm the exact branch name locally with `git branch`; the repository itself is already initialized, per project kickoff).

**Current dependencies:** Confirmed, not yet installed — see `TASK_CONTEXT.md`.

**Things NOT to change:** The PRD (`PRD/second-brain-app-PRD.md`) is the source of truth for scope — don't add V2/V3 features into Phase 1 without updating the PRD first and logging why in `DECISIONS.md`.

**Warnings:** Don't build any automated scraping against Instagram/TikTok/YouTube — PRD Section 17 flags this as a Terms-of-Service risk. Capture stays user-initiated (paste URL, upload file, share-sheet/extension).

**Latest successful build:** N/A

**Latest successful test:** N/A

**Latest database schema:** N/A — see `DATABASE_SCHEMA.md` for the draft, not-yet-migrated schema.

**Current environment variables:** N/A

**Current AI pipeline:** Not built. Planned: extraction → LLM tagging/summary → embedding (see PRD Section 10).

**Remaining roadmap:** Full PRD Sections 7.1–7.3 (MVP → V2 → V3).
