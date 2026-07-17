# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** July 16, 2026

---

## Current Milestone
Phase 0 — Project Setup (not started)

## Current Feature
None yet. First task: resolve the open questions in PRD Section 20 (web vs. native, hosted vs. self-hosted AI, single-user vs. multi-tenant) before scaffolding the repo.

## Overall Progress
0%

## Folder Structure
Not yet created. Proposed structure lives in `ARCHITECTURE.md` — confirm before creating it on disk.

## Architecture Overview
See `ARCHITECTURE.md`. Source of truth for feature scope is the PRD (`second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Not started |
| Backend | Not started |
| AI pipeline (tagging/embedding/chat) | Not started |
| Database | Not started |
| Deployment | Not started |

## Completed Features
None.

## Pending Features
Full MVP scope per PRD Section 7.1: capture (URL/file/text) → processing pipeline (extraction/OCR/transcription) → auto-tagging & summary → semantic search → chat with citations → basic browse UI.

## Current Bugs
None (nothing built yet).

## Known Limitations
None yet.

## Environment Variables
TBD once stack is confirmed (will include at minimum: database URL, object storage credentials, LLM API key, transcription API key, auth secret).

## Installed Dependencies
None yet.

## Current Branch
`main` (assumed — confirm once repo is initialized)

## Build Status
N/A — repo not created

## Last Successful Test
N/A

## Next Milestone
Complete Phase 0: repo scaffolding, auth, DB schema, basic item CRUD (see `TASK_CONTEXT.md`).

## Important Decisions
See `DECISIONS.md`.

## Lessons Learned
None yet — this section grows as the project does.
