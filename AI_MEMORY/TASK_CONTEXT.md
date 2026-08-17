# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 1 (MVP). Article capture + extraction is implemented and developer-confirmed working. This task makes the LLM enrichment stage optional so the rest of the pipeline isn't blocked on a funded Anthropic API key the developer won't have for an extended period.

**Current Task:** `worker/src/jobs/stages/generate-summary-and-tags.ts` was throwing (and thereby failing the whole item) whenever `LLM_API_KEY` was unset. Make that stage skip cleanly instead — no throw, no failed item, no retry — while leaving everything about the *configured* case completely unchanged. Full design reasoning: `AI_MEMORY/DECISIONS.md` Decision #16.

**What changed and why:**
- `worker/src/llm/client.ts`: `LLMClient` interface gains `isConfigured(): boolean`; real implementation is `Boolean(process.env.LLM_API_KEY)` — the exact same truthiness check the real `generateSummaryAndTags` method already used before throwing, now exposed as its own method so a caller can ask the question instead of triggering (and having to catch) the throw.
- `worker/src/jobs/stages/generate-summary-and-tags.ts`: checks `llm.isConfigured()` as the very first line, before fetching the item or anything else. If `false`: logs one informational line (pino, matching the module-scope-logger pattern already used in `worker/src/index.ts` and `worker/src/queue/item-processing.ts`) and returns. Every existing guard (item not found, already summarized, no extracted text) is unchanged and still runs, still in the same order, for the configured case.
- `process-item.ts`: **zero changes.** A stage resolving without throwing already meant "move on to the next stage / mark ready" — that's exactly the behavior this needed, and it already existed.
- No backend changes. No database changes. No changes to article extraction.

**Files changed:**
- Modified: `worker/src/llm/client.ts`, `worker/src/jobs/stages/generate-summary-and-tags.ts`, `worker/src/jobs/stages/generate-summary-and-tags.test.ts` (`makeLLM` helper updated for the wider interface; one new test), `worker/src/llm/client.test.ts` (two new tests for `isConfigured()`)
- Memory: `AI_MEMORY/DECISIONS.md` (#16), `ARCHITECTURE.md` (Section 6), `DATABASE_SCHEMA.md` (Known Limitations — the new summary/tags ambiguity), `API_SPEC.md` (`POST /items` — LLM enrichment now explicitly conditional), `.env.example` (`LLM_API_KEY` comment rewritten to describe it as genuinely optional), `PROJECT_STATE.md`, `TASK_CONTEXT.md` (this file), `HANDOVER.md`, `CHANGELOG.md`
- **No ADR, no database migration, no API contract change.** See Decision #16 for why this didn't warrant a new standalone ADR (a refinement of `adr/0010`'s scope, not a new topic).

**Files that must NOT be modified, and were not:** `worker/src/jobs/process-item.ts` (orchestration — untouched, on purpose, to prove the fix didn't need it), `worker/src/jobs/stages/extract-article-text.ts` and `worker/src/extraction/article-extractor.ts` (article extraction — already works independently of the LLM, untouched), `backend/*` (no API-facing change), `database/migrations/*` (no schema change), any Supabase credentials, any provider/model configuration inside `llm/client.ts` beyond the new `isConfigured` method.

**Dependencies involved:** None added, none changed.

**Current APIs:** No change. `POST /items` and `GET /items` request/response shapes are byte-identical to before this task.

**Database tables involved:** None changed. `item.summary`/`item.tags` simply get written less often now (only when a key is configured) — no schema difference, same nullable columns as always.

**Expected Output — the developer's own described scenario:** `POST /items` with `{"source_type": "article", "source_url": "https://en.wikipedia.org/wiki/Sikkim"}` and no `LLM_API_KEY` set anywhere → `201` (unchanged) → worker extracts the article, writes `title`/`extracted_text` (unchanged, already working) → worker's tagging stage sees `isConfigured() === false`, logs one line, returns immediately → item reaches `status: "ready"` → `GET /items` shows the item with real extracted content, `summary: null`, `tags: []`, no `"item processing failed"` anywhere.

**Known Issues:**
- *New, deliberate, not a bug (Decision #16's own Tradeoffs):* an item's empty `summary`/`tags` is now ambiguous between "LLM never configured" and "LLM configured but produced nothing" — both look identical in the row. Not fixed with a schema change; not warranted for one boolean condition.
- *Carried over, unrelated to this task:* PDF/image/audio capture, embedding/semantic search, chat, JavaScript-rendered-page extraction, author/publish-date/hero-image capture, reconciliation sweep for stuck items — all still not built.

**Scope Boundaries:** Exactly what was asked, nothing more. Did NOT: remove or weaken the existing LLM/Anthropic implementation (it's fully intact, unchanged, and runs exactly as before whenever a key is configured); remove `LLM_API_KEY` from configuration; add a fake/mock summary or tags; add a new AI provider or any fallback provider; touch article extraction's own code; touch `process-item.ts`'s orchestration; add a database migration; change any API response shape; retry logic of any kind for the missing-key case (there's nothing to retry — it's not a transient condition).

**Definition of Done:**
- [x] `LLMClient.isConfigured()` added, real implementation matches the existing truthiness check exactly
- [x] `generateSummaryAndTags` checks it first, skips cleanly (no fetch, no call, no write, no throw) when `false`
- [x] Configured-case behavior fully unchanged — verified both by the existing test suite passing unmodified in substance and by a fresh manual end-to-end simulation with a faked Anthropic response
- [x] `process-item.ts` untouched — confirmed by inspection, not just claimed
- [x] Tests: 1 new stage test (skip case, asserts zero calls to repo/LLM) + 2 new `isConfigured()` tests (each carefully restoring `process.env.LLM_API_KEY` in a `finally` block, confirmed not to leak into other tests) — **73/73 total passing** (37 backend unchanged, 36 worker up from 33), zero credentials, zero network calls
- [x] `npm run typecheck --workspace=backend`, `--workspace=worker`; `npm run test --workspace=backend`, `--workspace=worker`; `npm run build --workspace=backend`, `--workspace=worker` — all six clean, run exactly as the developer specified
- [x] Two manual end-to-end simulations (key absent, key present) run directly against the real stage functions — not part of the committed suite, but real evidence the fix behaves as intended beyond what the unit tests alone assert
- [x] `AI_MEMORY/` updated — Decision #16, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_SPEC.md`, `.env.example`
- [ ] **User action required:** re-run the exact scenario already reported (submit the Wikipedia article URL with no `LLM_API_KEY` set) and confirm it now succeeds end to end, matching "Expected Output" above.
