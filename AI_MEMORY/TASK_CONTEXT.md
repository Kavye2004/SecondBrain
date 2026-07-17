# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 0 — Project Setup

**Current Feature:** Project initialization

**Objective:** Resolve the open questions in PRD Section 20 (web vs. native, hosted vs. self-hosted AI pipeline, single-user vs. multi-tenant auth), then scaffold the repo: folder structure, dependency install, database schema creation, and a minimal working item-CRUD endpoint.

**Files being modified:** None yet — repo does not exist.

**Files that must NOT be modified:** N/A yet.

**Dependencies involved:** TBD — locked in once `DECISIONS.md` entries #1–#4 are confirmed.

**Current APIs:** None yet. First target: `POST /items` and `GET /items` (see `API_SPEC.md`).

**Database tables involved:** `Item` (first table to create — see `DATABASE_SCHEMA.md`).

**Expected Output:** A running repo where you can hit `POST /items` with raw text and `GET /items` to see it listed back, backed by a real Postgres table. No AI processing yet — that's the next task after this one.

**Known Issues:** None yet.

**Scope Boundaries:** MVP only, per PRD Section 7.1. Do not implement browser extension, video ingestion, projects, or canvas view yet — those are V2/V3.

**Definition of Done:**
- [ ] Open questions in PRD Section 20 answered and logged in `DECISIONS.md`
- [ ] Repo scaffolded per `ARCHITECTURE.md` folder structure
- [ ] Database connected, `Item` table created via migration
- [ ] `POST /items` (text only, no processing pipeline yet) and `GET /items` working end-to-end
- [ ] `PROJECT_STATE.md` updated to reflect Phase 0 completion
- [ ] STEPS.md / BOOK volume entry written for every step taken above
