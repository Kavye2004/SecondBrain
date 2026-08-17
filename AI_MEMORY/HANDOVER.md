# HANDOVER.md — Second Brain

> If a future conversation starts with zero chat history, this file (plus PROJECT_STATE.md, ARCHITECTURE.md, TASK_CONTEXT.md, DECISIONS.md) should be enough to pick up exactly where things left off. Overwrite this at the end of every session.

---

**Current milestone:** Article capture + extraction is implemented and developer-confirmed working on their own machine. This session: LLM enrichment made optional (`Decision #16`) — the developer will not have a funded Anthropic API key for roughly 1-2 years, and the pipeline must not (and now doesn't) block on that.

**Current feature:** `generateSummaryAndTags` now checks a new `LLMClient.isConfigured()` method first, before doing anything else. Unconfigured → logs one line, returns immediately, no throw. Configured → completely unchanged behavior. `process-item.ts`'s orchestration needed zero changes.

**Current architecture:** Unchanged in shape — `PIPELINE_STAGES` is still `[extractArticleText, generateSummaryAndTags]`, same order, same DI pattern. What changed is entirely inside the second stage's own first line.

**Files modified this session (August 17, 2026):** `worker/src/llm/client.ts`, `worker/src/jobs/stages/generate-summary-and-tags.ts`, `worker/src/jobs/stages/generate-summary-and-tags.test.ts`, `worker/src/llm/client.test.ts`. Memory: `DECISIONS.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `API_SPEC.md`, `.env.example`, `PROJECT_STATE.md`, `TASK_CONTEXT.md`, `HANDOVER.md` (this file), `CHANGELOG.md`.

**What actually happened this session:** The developer reported that, after resolving the earlier auth investigation, article extraction now works fully on their real machine — a real Wikipedia URL successfully reaches the LLM stage — but then fails there with "Missing LLM_API_KEY," because they don't have one and won't for an extended period. Explicit instructions: keep the LLM implementation fully intact for future use, don't remove the env var, don't fake a summary, don't add a fallback provider, don't touch article extraction, don't invent new architecture — just make the missing key a non-fatal, skip-and-continue condition. Inspected the actual current pipeline first (not assumed): confirmed `generateSummaryAndTags`'s real `LLMClient` implementation already had exactly the right truthiness check (`if (!LLM_API_KEY) throw ...`), just expressed as a throw instead of an askable precondition. Added `isConfigured()` to the `LLMClient` interface (same check, exposed as a method), and one guard at the top of the stage that checks it before touching the database or the LLM at all. Verified `process-item.ts` needed no change by inspection — a stage resolving without throwing was already sufficient for the loop to move on and mark the item ready. Ran two manual end-to-end simulations directly against the real stage functions (not part of the committed test suite) — one with no key (confirming `status: "ready"`, real `title`/`extracted_text`, `summary: null`, `tags: []`, no throw) and one with a key and a faked Anthropic response (confirming the existing enrichment path is completely unaffected) — both matched the developer's own described desired behavior exactly.

**Current TODO:**
1. ~~Phase 0~~ ✅ ~~Capture pipeline foundation~~ ✅ ~~Article capture + extraction~~ ✅ (developer-confirmed on real machine).
2. **LLM enrichment made optional** — implemented, sandbox-validated, matches the developer's exact reported scenario in a manual simulation. **Needs the developer's own re-confirmation**: resubmit the same Wikipedia URL with no `LLM_API_KEY` set, confirm it now reaches `"ready"` with no failure.
3. Once #2 is confirmed: pick the next Phase 1 step — PDF/image/audio capture, or embedding/semantic search. Not decided. (Embedding/semantic search, if chosen, will need its own version of this same "is the dependency configured" question — worth reusing this step's pattern rather than re-deriving it.)
4. Still deferred: `item.user_id` NOT NULL/FK migration; reconciliation sweep for stuck items; chunking for long `extracted_text`; JavaScript-rendered-page extraction; author/publish-date/hero-image capture.
5. Whenever the developer *does* eventually get a funded Anthropic key (their own stated timeframe: ~1-2 years out) — no code change needed at that point. Setting `LLM_API_KEY` is enough; every item processed from then on gets real enrichment, exactly as if the key had always been set. Worth remembering this the next time this comes up, so it isn't mistaken for unfinished work.

**Known Bugs:** None open. This session was a deliberate behavior change (Decision #16), not a bug fix — the original "throw on missing key" behavior was working as designed at the time it was built (Decision #14), just no longer the right design once "no key, indefinitely" became the actual, stated deployment reality.

**Next exact step:** Developer re-runs their exact original scenario (Wikipedia URL, no `LLM_API_KEY`) and confirms `201` → `"ready"` → real extracted content, `summary: null`, `tags: []`, no failure — and shares real terminal/API output. Once confirmed, decide the next Phase 1 step (TODO #3).

**Commands to run:** See this session's delivered response → Commands to run. Summary: apply the script (no new dependencies — `npm install` is a no-op but harmless to re-run), `npm run typecheck --workspace=backend`, `npm run typecheck --workspace=worker`, `npm run test --workspace=backend`, `npm run test --workspace=worker`, `npm run build --workspace=backend`, `npm run build --workspace=worker`, then the manual re-test.

**Current branch:** `main` (assumed default — confirm locally with `git branch`).

**Current dependencies:** None added or changed this session.

**Things NOT to change:** `worker/src/jobs/process-item.ts` (orchestration — proven not to need any change for this fix), `worker/src/jobs/stages/extract-article-text.ts` and `worker/src/extraction/article-extractor.ts` (article extraction — already independent of the LLM, untouched), the actual LLM provider/model/HTTP-call logic inside `llm/client.ts` (only `isConfigured()` was added — `generateSummaryAndTags`'s real implementation is otherwise byte-identical), `backend/*`, `database/migrations/*`.

**Warnings:** None new. The earlier session's connectivity/auth item and the funded-API-key question are both now fully decoupled from each other and from the rest of the pipeline working — don't conflate "LLM enrichment is optional" with "the earlier auth investigation is resolved" if both come up again; they're unrelated conditions.

**Latest successful build (developer-confirmed, real machine):** Article extraction, per the developer's own report this session — a real Wikipedia URL successfully extracted, reaching (and, before this fix, failing at) the LLM stage. This session's own fix is not yet re-confirmed on their machine.

**Latest successful test (developer-confirmed, real machine):** Same as above.

**This session's sandbox validation (informational — still needs the developer's own confirmation):** `npm run typecheck --workspace=backend` and `--workspace=worker` (clean), `npm run test --workspace=backend` (37/37, unchanged) and `--workspace=worker` (36/36, up from 33), `npm run build --workspace=backend` and `--workspace=worker` (clean) — all six commands run exactly as the developer specified. Plus two manual end-to-end simulations against the real (uncompiled, run via `tsx`) stage functions, described under "What actually happened," above.

**Latest database schema:** `database/migrations/0001_create_item_table.sql`, confirmed applied. No change this session.

**Current environment variables:** No new variables. `LLM_API_KEY`'s comment in `.env.example` rewritten this session to describe it as genuinely, indefinitely optional rather than something to fill in soon. Everything else unchanged.

**Current AI pipeline:** `PIPELINE_STAGES` still `[extractArticleText, generateSummaryAndTags]`. The second stage is now conditionally a no-op based on `LLM_API_KEY`'s presence — the only behavioral change this session made.

**Remaining roadmap:** Full PRD Sections 7.1–7.3. Immediately next: developer re-confirmation of this session's fix, then PDF/image/audio capture or embedding/semantic search as the next real step.
