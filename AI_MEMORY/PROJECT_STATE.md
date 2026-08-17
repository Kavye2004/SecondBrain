# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** August 17, 2026

---

## Current Milestone
Phase 1: capture pipeline foundation, article (URL) capture + extraction, and LLM summary/tagging are all implemented. This step's change: **LLM enrichment is now OPTIONAL, not required** (Decision #16) — the developer will not have a funded Anthropic API key for an extended period (~1-2 years), and the pipeline must not (and, as of this step, does not) block on that. Article extraction's own manual validation on the developer's real machine is confirmed working (per their own report, submitting a real Wikipedia URL reached the LLM stage successfully before this step's fix).

## Current Feature
`worker/src/jobs/stages/generate-summary-and-tags.ts` now checks `llmClient.isConfigured()` (new method on `LLMClient`, `worker/src/llm/client.ts` — `Boolean(process.env.LLM_API_KEY)`) as its very first action, before fetching the item or doing anything else. If `LLM_API_KEY` is unset, the stage logs one line and returns immediately — no item fetch, no LLM call, no write, no throw, no retry. `process-item.ts`'s orchestration required **zero changes**: a stage that resolves without throwing is indistinguishable, from the loop's perspective, from one that did real work, so the item proceeds straight to `status: "ready"`. `title`/`extracted_text` (from article extraction, when applicable) are unaffected; `summary`/`tags` simply stay in their existing empty/null state. When `LLM_API_KEY` *is* set, behavior is completely unchanged — `isConfigured()` returns `true`, the stage runs exactly as it always has, and a call that fails for any *other* reason (bad key, rate limit, malformed response) still throws and still fails the item.

**No fake/mock summary or tags were introduced** — the developer was explicit about this, and it wasn't done. An item processed without a configured LLM has genuinely empty `summary`/`tags`, not placeholder text pretending enrichment happened.

**Validation status:** Sandbox-validated — typecheck, build, and the full test suite green (37 backend, 36 worker — 70 unchanged +3 new worker tests), entirely credential-free. Additionally hand-verified end-to-end outside the automated suite (not part of the committed test files): a full simulated pipeline run — `extractArticleText` then `generateSummaryAndTags`, real stage functions, fake repo/extractor, `LLM_API_KEY` unset — confirmed the item reaches `status: "ready"` with `title`/`extracted_text` populated and `summary: null`/`tags: []`, matching the developer's own described desired behavior exactly. A second such run with `LLM_API_KEY` set and a faked Anthropic response confirmed the existing enrichment path is completely unaffected. **Not yet re-confirmed on the developer's own machine** — this step directly addresses a scenario the developer already reproduced on their real machine (article extraction succeeding, then hitting the "Missing LLM_API_KEY" throw), so their own re-test should be a fast, high-confidence confirmation.

## Overall Progress
Phase 0: 100%, confirmed complete. Phase 1: capture pipeline foundation confirmed complete; LLM tagging stage implemented (now optional per this step); article capture + extraction implemented, developer-confirmed working on their own machine. Remaining Phase 1 work per PRD Section 7.1: PDF/image/audio capture, vector embedding + semantic search, RAG chat with citations, item list/grid UI.

## Folder Structure
Unchanged by this step — no new files, no new directories. See `ARCHITECTURE.md` Section 2.

## Architecture Overview
See `ARCHITECTURE.md`, especially Section 6 (AI Pipeline — now documents the optional-enrichment behavior). Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Scaffolded only — no real UI yet |
| Backend | `GET /health`, `POST`/`GET /items` — **unchanged by this step**, no request/response shape change |
| Worker | Item lifecycle (`processing` → `ready`/`failed`) confirmed working end-to-end. Two real pipeline stages: article extraction (developer-confirmed working), LLM tagging (**now optional** — this step) |
| AI pipeline (tagging/embedding/chat) | **Tagging & summarization: implemented, now explicitly optional** (Decision #16) — an unset `LLM_API_KEY` is a normal, expected, indefinite operating condition, not a temporary blocker to work around. Embedding and chat: not started |
| Database | `item` table confirmed applied; no schema change this or any recent step |
| Deployment | Not started |

## Completed Features
Phase 0. Capture pipeline foundation. Article (URL) capture + extraction — **developer-confirmed working on their real machine.** LLM summary & tagging pipeline stage — implemented, sandbox-validated, pipeline wiring developer-confirmed, **now optional rather than required** (this step). Auth verification mechanism — inspected in detail, confirmed correct; a real logging gap found and fixed.

## Pending Features
PDF/image/audio capture, vector embedding + semantic search, RAG chat with citations, item list/grid UI, category/project suggestion (FR-11(c)), JavaScript-rendered-page extraction. Live LLM call itself — still not exercised against a real, funded Anthropic key (expected to remain the case for ~1-2 years, per the developer; no longer blocking, per this step, but also not resolved).

## Current Bugs
None open. See Lessons Learned for the two found-and-fixed this session's predecessor (`removeAdditional`, auth logging) and this step's own change (not a bug — a deliberate behavior change, see Decision #16).

## Known Limitations
- **An item's empty `summary`/`tags` (once `status` is `"ready"`) is now ambiguous between two causes** (this step — Decision #16's own Tradeoffs): "LLM was never configured" versus "LLM was configured but somehow produced nothing." Both look identical in the row; only server logs or checking `LLM_API_KEY`'s presence currently distinguish them. Not fixed with a new column — not warranted for a single boolean condition currently; revisit if a second reason for empty enrichment is ever added.
- **No JavaScript rendering for article extraction.** A plain `fetch` only sees a page's initial HTML response.
- **No author/publish-date/hero-image capture.** FR-1 mentions these; the `item` table has no columns for them beyond `title`.
- **Minimal SSRF posture for article extraction.** Protocol allowlist only, no private/loopback IP-range defense.
- **No reconciliation sweep for stuck items.** An item whose job is lost entirely stays at `status: "processing"` forever.
- **No chunking for long `extracted_text`** sent to the LLM (12,000-character truncation) — unaffected by this step, only relevant when a key is actually configured.
- **Enqueue failures are invisible to the client.**
- `item.user_id` is application-enforced but not yet database-enforced. No login UI exists yet.

## Environment Variables
`.env.example` at the repo root. **This step:** `LLM_API_KEY`'s comment updated to describe it as genuinely optional — leaving it unset is a normal, supported, indefinite configuration, not a temporary gap to fill in later. No new environment variables, no variables removed. `LLM_MODEL`, `REDIS_URL`, `SUPABASE_*`, `AUTH_ALLOWED_EMAIL`, `DATABASE_URL`, `PORT`, `TRANSCRIPTION_API_KEY` (reserved, unused) all unchanged.

## Installed Dependencies
None added or changed this step.

## Current Branch
`main` (assumed default — confirm locally with `git branch`).

## Build Status
Sandbox-validated: `npm run typecheck --workspace=backend` and `--workspace=worker` both clean; `npm run build --workspace=backend` and `--workspace=worker` both clean; `npm run test --workspace=backend` (37/37) and `--workspace=worker` (36/36, up from 33) both clean — **73/73 total**, zero credentials anywhere in the sandbox (explicitly confirmed no `LLM_API_KEY` leaks between the two tests that intentionally set/unset it in `llm/client.test.ts` — each restores the original value in a `finally` block). Additionally, two manual end-to-end simulations (not part of the committed test suite, run directly against the compiled/transpiled stage functions) confirmed the exact desired real-world behavior in both the key-absent and key-present cases. **Not yet reconfirmed on the developer's actual machine.**

## Last Successful Test
Sandbox only: 73/73 (37 backend, unchanged; 36 worker, up from 33). New this step: `generate-summary-and-tags.test.ts` (+1 — the skip-when-unconfigured case, asserting zero repository/LLM calls), `llm/client.test.ts` (+2 — `isConfigured()` true/false, each carefully restoring `process.env.LLM_API_KEY` afterward so no state leaks into other tests in the same process). Zero network calls anywhere in either suite.

## Next Milestone
Developer re-confirms the exact scenario they originally reported (submit `https://en.wikipedia.org/wiki/Sikkim` as an article capture with no `LLM_API_KEY` set) now succeeds fully — `201`, item reaches `"ready"`, `GET /items` shows real `title`/`extracted_text` with `summary: null`/`tags: []`, no failure. Once confirmed, decide the next Phase 1 step: PDF/image/audio capture, or embedding/semantic search.

## Important Decisions
See `DECISIONS.md`, particularly Decision #16 (this step) and `adr/` for decisions substantial enough for a full standalone record. This step deliberately did **not** get a new ADR file — see Decision #16's own "See also" for why (a refinement of `adr/0010`'s scope, not a new topic).

## Lessons Learned
**The `removeAdditional` bug and the auth-logging gap:** both found and fixed in the immediately preceding sessions — full accounts preserved in this file's own git history / the relevant CHANGELOG entries, not repeated here to keep this file focused on the current step.

**Distinguishing "this item has a problem" from "this deployment has a standing, indefinite condition" (this step):** every previous failure mode this pipeline handles — a missing item, a bad Supabase read, a malformed LLM response, a write failure — really is that specific item's problem, and correctly fails just that job. An absent `LLM_API_KEY` is categorically different: it's true for every item alike, for as long as the developer doesn't have a funded key (here, an explicitly long, known timeframe — not a transient blip worth retrying through). Treating it identically to a per-item failure was the original design (Decision #14) — reasonable at the time, since nothing about that step's scope required distinguishing the two — but became the wrong call once a concrete, long-lived deployment without any LLM access was the actual, stated situation, not a hypothetical edge case. The fix's shape is worth noting: a single new predicate (`isConfigured()`) checked *before* anything else in the stage, rather than, say, catching-and-swallowing the specific "Missing LLM_API_KEY" error message after the fact — the latter would have coupled correct behavior to matching a specific error string (fragile, easy to break silently if that message ever changes), where checking the actual precondition directly doesn't depend on any particular error text staying stable.
