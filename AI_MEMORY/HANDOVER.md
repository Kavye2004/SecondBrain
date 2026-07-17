# HANDOVER.md — Second Brain

> If a future conversation starts with zero chat history, this file (plus PROJECT_STATE.md, ARCHITECTURE.md, TASK_CONTEXT.md, DECISIONS.md) should be enough to pick up exactly where things left off. Overwrite this at the end of every session.

---

**Current milestone:** Phase 0 — Project Setup (not yet started)

**Current feature:** Project initialization

**Current architecture:** Proposed only — see `ARCHITECTURE.md`. Nothing built yet.

**Files modified recently:** None — this is the initial documentation scaffold, generated from the PRD before any code exists.

**Current TODO:**
1. Answer PRD Section 20 open questions → log answers in `DECISIONS.md`
2. Scaffold repo per `ARCHITECTURE.md`
3. Set up database, create `Item` table
4. Build `POST /items` + `GET /items` (text-only, no AI pipeline yet)
5. Start `STEPS.md` / `BOOK/Volume-01-Foundation.md` documenting every step above

**Known Bugs:** None (nothing built yet).

**Next exact step:** Decide web-app vs. native-macOS-app (Decision #1 in `DECISIONS.md`) — this determines the entire stack, so it has to be answered first.

**Commands to run:** None yet.

**Current branch:** N/A — repo not initialized.

**Current dependencies:** None yet.

**Things NOT to change:** The PRD (`second-brain-app-PRD.md`) is the source of truth for scope — don't add V2/V3 features into Phase 1 without updating the PRD first and logging why in `DECISIONS.md`.

**Warnings:** Don't build any automated scraping against Instagram/TikTok/YouTube — PRD Section 17 flags this as a Terms-of-Service risk. Capture stays user-initiated (paste URL, upload file, share-sheet/extension).

**Latest successful build:** N/A

**Latest successful test:** N/A

**Latest database schema:** N/A — see `DATABASE_SCHEMA.md` for the draft, not-yet-migrated schema.

**Current environment variables:** N/A

**Current AI pipeline:** Not built. Planned: extraction → LLM tagging/summary → embedding (see PRD Section 10).

**Remaining roadmap:** Full PRD Sections 7.1–7.3 (MVP → V2 → V3).
