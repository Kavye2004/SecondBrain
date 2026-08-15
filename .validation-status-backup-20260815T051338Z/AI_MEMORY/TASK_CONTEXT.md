# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 1 (MVP) — second step. Capture pipeline foundation confirmed complete by the developer at the start of this session (real Supabase + Redis, `status` observed flipping to `"ready"`).

**Current Feature:** First real `PIPELINE_STAGES` entry — an LLM-based summary + tagging stage (PRD Section 8.2, FR-11(a)/(b)). Full design reasoning: `adr/0010-llm-provider-for-tagging-and-summarization.md`; log entry: `AI_MEMORY/DECISIONS.md` Decision #14.

**Objective:** For every item that has `extracted_text` and hasn't been summarized yet, call an LLM to produce a 2-3 sentence summary and 3-6 tags, and write both back to the item row before its `status` flips to `"ready"`. This is the first entry in the `PIPELINE_STAGES` array that the capture pipeline foundation step deliberately left empty — proving that a real stage can be added as an isolated file, without touching the orchestration loop around it, exactly as that step's own code comment promised.

**Files changed:**
- New (worker): `worker/src/llm/client.ts` (`LLMClient` interface, real Anthropic-backed implementation, `parseSummaryAndTagsResponse`), `worker/src/llm/client.test.ts`, `worker/src/jobs/types.ts` (the `Stage` type, split out to avoid a circular import), `worker/src/jobs/stages/generate-summary-and-tags.ts`, `worker/src/jobs/stages/generate-summary-and-tags.test.ts`
- New (docs): `adr/0010-llm-provider-for-tagging-and-summarization.md`
- Modified: `worker/src/db/items.ts` (`ItemsRepository` gains `getItem`/`updateItemContent`; new `ItemContentUpdate` type), `worker/src/jobs/process-item.ts` (`PIPELINE_STAGES` now contains `generateSummaryAndTags`; `processItemJob` gains an optional third `stages` parameter defaulted to `PIPELINE_STAGES`, for testability now that a real stage exists), `worker/src/jobs/process-item.test.ts` (existing tests updated for the fuller `ItemsRepository` shape and explicit `stages: []`; 2 new orchestration tests), `.env.example` (`LLM_API_KEY` now in use; new optional `LLM_MODEL`), `adr/README.md` (index table)
- Bug fix, found this session: `worker/package.json` and `backend/package.json`'s `test` script — quoted the glob (`--test 'src/**/*.test.ts'`) so Node's own recursive glob expands it, instead of the shell's non-recursive expansion silently dropping test files nested more than one directory deep. See `PROJECT_STATE.md` → Lessons Learned.
- Memory: `AI_MEMORY/DECISIONS.md` (#14), `ARCHITECTURE.md` (Section 2 folder tree, Section 6 AI Pipeline, Section 7 Queue System), `API_SPEC.md` (`POST /items` — summary/tags now populated, title/project_id still null), `DATABASE_SCHEMA.md` (new Known Limitations entries), `PROJECT_STATE.md`, `TASK_CONTEXT.md` (this file), `HANDOVER.md`, `CHANGELOG.md`, `BOOK/Volume_05_AI_Pipeline.md` (new), `BOOK/TABLE_OF_CONTENTS.md`

**Files that must NOT be modified:** `database/migrations/0001_create_item_table.sql` (no schema change this step — `summary`/`tags` columns already existed), `backend/src/routes/items.ts`, `backend/src/services/items.ts`, `backend/src/db/items.ts`, `backend/src/db/auth.ts`, `backend/src/plugins/auth.ts`, `backend/src/routes/health.*`, `backend/src/index.ts`, `worker/src/queue/item-processing.ts`, `worker/src/index.ts` — all untouched. The capture/CRUD layer (`POST`/`GET /items`) is unchanged; this step is entirely inside `worker/`.

**Dependencies involved:** None added. The LLM client calls the Anthropic Messages API directly via Node's built-in global `fetch` rather than adding `@anthropic-ai/sdk` — see the ADR's Alternatives Considered.

**Current APIs:** `GET /health`, `POST /items`, `GET /items` — no new HTTP endpoints this step, no change to request/response shapes. Behavior visible through `GET /items` changes: `summary` and `tags` are now populated (not just `null`/`[]`) once an item reaches `status: "ready"`.

**Database tables involved:** `item` — no migration change this step. Behavior change without a schema change: `item.summary` and `item.tags` now get written by `worker/` (via the new `updateItemContent`), not just `item.status`.

**Expected Output:** Once the developer runs `backend/` and `worker/` together against a real Supabase project, a running Redis instance, and a real `LLM_API_KEY` in `.env`, creating a text item via `POST /items` results in its `status` flipping from `"processing"` to `"ready"`, and a subsequent `GET /items` shows that item with a non-null `summary` and a non-empty `tags` array. `title` and `project_id` remain `null` — expected, not a bug (see Known Issues).

**Known Issues:**
- *New, deliberately deferred, not a bug:* FR-11(c) (suggested category/project) is not implemented — no `project` table exists yet (Phase 2, PRD Section 16). No title is generated either — FR-11 doesn't ask for one, and FR-1's title extraction is specific to URL captures, which `POST /items` doesn't accept yet.
- *New, deliberately deferred, not a bug:* no chunking for long `extracted_text` — input is truncated to 12,000 characters before being sent to the LLM (cost control, PRD Section 17). A genuinely long captured text gets a summary based only on its first ~12,000 characters. See the ADR's Tradeoffs.
- *New, deliberately deferred, not a bug:* a BullMQ retry of this stage after it has already succeeded once (e.g., a later stage or the final status write fails) would re-call the LLM and re-bill, were it not for a cheap idempotency guard — `generateSummaryAndTags` skips calling the LLM if `item.summary` is already set. This guard is currently untested against a real second stage (there isn't one yet), only against the retry scenario itself.
- *New this session, found and fixed, not deferred:* the `test` npm script bug described in `PROJECT_STATE.md` → Lessons Learned — fixed, not carried forward as an open issue.
- *Carried over from the capture pipeline foundation step, still not addressed (deliberately out of this step's scope too):* no reconciliation sweep for items whose job is lost entirely; `item.user_id` still nullable at the database level. Neither required any change for this step.

**Scope Boundaries:** One pipeline stage only. Explicitly not built this step, per the developer's own instructions: embeddings, semantic search, RAG chat. Also not built: URL/file capture (still text-only, unchanged), title generation, category/project suggestion, extraction/OCR/transcription stages, a reconciliation sweep for stuck items, the deferred `item.user_id` database migration, any frontend work, any change to existing HTTP endpoint request/response shapes.

**Definition of Done:**
- [x] `worker/src/llm/client.ts` — `LLMClient` interface, real Anthropic-backed implementation (direct HTTP, no SDK), `parseSummaryAndTagsResponse` exported and independently tested
- [x] `worker/src/db/items.ts` — `ItemsRepository` gains `getItem`/`updateItemContent`, both implemented against the real Supabase client, dynamically imported per-call (same pattern as `updateItemStatus`)
- [x] `worker/src/jobs/stages/generate-summary-and-tags.ts` — the real stage: fetches the item, no-ops if there's no text or it's already summarized, calls the LLM, writes the result, throws on any failure (repository error, missing item, LLM failure, write failure)
- [x] `worker/src/jobs/process-item.ts` — `PIPELINE_STAGES` now contains the real stage; `processItemJob` gains an injectable `stages` parameter so its own orchestration tests stay credential-free
- [x] Automated tests: 7 updated/new worker orchestration tests (`process-item.test.ts`) + 7 new stage tests (`generate-summary-and-tags.test.ts`) + 9 new parsing tests (`llm/client.test.ts`) — 20 worker tests total (up from 3), 50/50 passing in sandbox alongside the unchanged 30 backend tests, all credential-free (verified with no `LLM_API_KEY`/`SUPABASE_*`/`REDIS_URL` set anywhere in the sandbox)
- [x] Sandbox-validated: `npm run typecheck`, `npm run build`, `npm run test` all clean (all 4 workspaces)
- [x] `adr/0010-llm-provider-for-tagging-and-summarization.md` written and indexed in `adr/README.md`
- [x] `AI_MEMORY/` and `BOOK/` updated (this step's own required documentation)
- [ ] **User action required:** run `backend/` and `worker/` together locally against a real Supabase project, a running Redis instance, and a real `LLM_API_KEY` in `.env`; create a text item via `POST /items`, confirm `status` flips to `"ready"` and a subsequent `GET /items` shows a populated `summary` and `tags`. Exact commands in this step's delivered response. This is the first step where a manual end-to-end run makes a real, billed external API call — the sandbox test suite deliberately does not exercise it.
- [ ] Once confirmed: update this file's Definition-of-Done checkboxes and `PROJECT_STATE.md`. Next step (separate, future): pick the next Phase 1 processing stage — most likely URL/file capture (extraction), or moving toward embedding/semantic search.
