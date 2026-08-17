# HANDOVER.md — Second Brain

> If a future conversation starts with zero chat history, this file (plus PROJECT_STATE.md, ARCHITECTURE.md, TASK_CONTEXT.md, DECISIONS.md) should be enough to pick up exactly where things left off. Overwrite this at the end of every session.

---

**Current milestone:** Article (URL) capture + extraction (`adr/0011`) is implemented and sandbox-validated, still pending the developer's own manual confirmation. This session was a diagnostic detour, triggered during that pending confirmation: a reported auth failure (`401`, ~10.5 seconds, `reason: "invalid_token"`) for a token independently confirmed valid against Supabase directly.

**Current feature:** No new feature this session. One minimal, narrowly-scoped fix: `backend/src/plugins/auth.ts`'s log line now includes the underlying `error` message on an auth failure, not just the coarse `reason` category — a real, pre-existing gap this investigation surfaced, unrelated to article capture itself.

**Current architecture:** Unchanged. The auth verification mechanism (`supabase.auth.getUser(token)`, `adr/0008`) was inspected in detail and confirmed correct — this session did not touch it.

**Files modified this session (August 15, 2026, same-day follow-up to article capture):** `backend/src/plugins/auth.ts`, `backend/src/plugins/auth.test.ts`. Memory: `API_SPEC.md`, `PROJECT_STATE.md`, `TASK_CONTEXT.md`, `HANDOVER.md` (this file), `CHANGELOG.md`.

**What actually happened this session:** Given a reported symptom (valid token, 401, ~10.5s delay) with explicit instructions not to assume the token was invalid and not to redesign auth, worked through the actual auth stack end to end rather than guessing: confirmed `db/auth.ts`'s verification mechanism matches `adr/0008` exactly (no mismatch between docs and code); used the response code itself (401, not 500) as evidence that `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` were present in the running process (`db/supabase.ts` throws synchronously if either is missing); read `@supabase/auth-js`'s actual installed source directly — not assumed from its documentation — to confirm `getUser(jwt)` makes exactly one HTTP request with no SDK-level retries, ruling out "the SDK itself is slow" as an explanation for the delay; found that a raw fetch failure inside that request gets wrapped into an `AuthRetryableFetchError` but is also printed via a bare `console.error(e)` to the process's own console first, meaning the SDK already surfaces the real underlying network error somewhere the developer can see it today, without any code change. Concluded the ~10.5-second delay is most consistent with Node's default fetch (undici) connection timeout (10 seconds) elapsing on a connection that never completed — a network-level problem between the backend process and Supabase, not Supabase rejecting the token (which fails fast either way). Separately, found and fixed a real, narrow gap in this codebase's own code: the structured auth-failure log discarded the one field (`result.error`) that would let "Supabase said no" be told apart from "couldn't reach Supabase" without leaving the backend's own logs. Did not touch the verification mechanism, Supabase credentials, article capture's code, or add any timeout/retry logic — the underlying connectivity cause is environmental and outside what a source change here can fix, consistent with the explicit instructions for this step.

**Current TODO:**
1. ~~Phase 0~~ ✅ Confirmed complete.
2. ~~Capture pipeline foundation~~ ✅ Confirmed complete.
3. ~~LLM summary + tagging stage~~ ✅ Implemented, pipeline wiring developer-confirmed. **Live-call happy path still externally blocked** (no funded Anthropic API key as of that session's feedback) — unrelated to and unaffected by this session.
4. **Article (URL) capture + extraction** — implemented, sandbox-validated, still pending the developer's own manual confirmation. This session's auth investigation was triggered while attempting that confirmation; the underlying connectivity issue (below) may need resolving before that manual test can actually complete.
5. **This session's open item:** the reported ~10.5-second-then-401 connectivity problem itself is not resolved — diagnosed as very likely environmental (see "What actually happened," above, and this step's delivered response for the exact local checks). Needs the developer's own investigation; nothing further to do here until they report back what those checks show.
6. Once #4 and #5 are both resolved: pick the next Phase 1 step — PDF/image/audio capture, or embedding/semantic search. Not decided.
7. Still deferred, untouched: `item.user_id` NOT NULL/FK migration; reconciliation sweep for stuck items; chunking for long `extracted_text`; JavaScript-rendered-page extraction; author/publish-date/hero-image capture.

**Known Bugs:** None open in this codebase. Two found and fixed across the article-capture session and this same-day follow-up: the `removeAdditional` validation bug, and this session's auth-logging gap. **Not a bug in this codebase, still open, environmental:** the ~10.5-second connectivity issue itself — see Lessons Learned in `PROJECT_STATE.md` for the full investigation, and this step's delivered response for what the developer should check locally.

**Next exact step:** Developer works through the local connectivity checks handed back in this step's delivered response (raw console output, `SUPABASE_URL` value comparison, testing connectivity from Node itself rather than curl, IPv6/proxy checks, project-paused check), applies this session's logging fix, retries `POST /items` with a real token, and shares back what the backend's console output and (now more detailed) structured log actually show. That will either point straight at the fix, or narrow it further. Once auth is working again, the still-pending article-capture manual validation (TODO #4) can actually be attempted.

**Commands to run:** See this session's delivered response → Commands to run. Summary: apply the script, `npm install` (no new dependencies this session, but harmless to re-run), `npm run typecheck`, `npm run test --workspace=backend`, then the local connectivity diagnostics (no npm commands — see the response for exact steps), then retry the original manual `POST /items` test.

**Current branch:** `main` (assumed default — confirm locally with `git branch`).

**Current dependencies:** None added or changed this session.

**Things NOT to change:** `backend/src/db/auth.ts` (the verification mechanism — confirmed correct, matches `adr/0008` exactly), `backend/src/services/auth.ts` (the `reason`/`error` classification), any Supabase credentials, article capture's own code (`worker/src/extraction/*`, `worker/src/jobs/stages/extract-article-text.ts`) — this investigation is unrelated to it and found no reason to touch it.

**Warnings:** This session's fix improves *log visibility* — it does not, by itself, fix the reported connectivity problem. Don't report the original symptom as resolved until the developer has actually confirmed a successful `POST /items` call with a real token after working through the local checks. If the improved log now shows an `error` message that's clearly one of Supabase's own rejection texts (not something like "fetch failed"), that changes the diagnosis — worth re-opening the investigation with that detail rather than assuming the network-timeout hypothesis was correct.

**Latest successful build (developer-confirmed, real machine):** Per the developer's status report from the LLM-tagging-stage session, the pipeline correctly reaches and invokes the LLM integration — confirmed on their own machine. No newer real-machine confirmation exists — article capture and this session's fix are both still sandbox-only.

**Latest successful test (developer-confirmed, real machine):** Same as above — unchanged by this session.

**This session's sandbox validation (informational — still needs the developer's own confirmation):** `npm run typecheck` (4/4 workspaces clean), `npm run build` (4/4 workspaces clean), `npm run test --workspace=backend --workspace=worker` — **70/70 passing** (37 backend, up from 36 post-article-capture; 33 worker, unchanged), all run with no `LLM_API_KEY`/`SUPABASE_*`/`REDIS_URL` present anywhere in the sandbox. Additionally, read `@supabase/auth-js`'s actual installed source directly (`node_modules/@supabase/auth-js/dist/module/GoTrueClient.js`, `lib/fetch.js`) as part of the diagnosis — not a test, but real evidence gathering, documented in full in `PROJECT_STATE.md` → Lessons Learned.

**Latest database schema:** `database/migrations/0001_create_item_table.sql`, confirmed applied. No change this session.

**Current environment variables:** No changes this session. Unchanged from the article-capture session: `LLM_API_KEY` (load-bearing), `LLM_MODEL` (optional), `REDIS_URL`, `SUPABASE_*`, `AUTH_ALLOWED_EMAIL`, `DATABASE_URL`, `PORT`, `TRANSCRIPTION_API_KEY` (reserved, unused). Worth the developer double-checking `SUPABASE_URL`'s exact value as part of this session's diagnostic checks — see the delivered response.

**Current AI pipeline:** Unchanged by this session — `PIPELINE_STAGES` still `[extractArticleText, generateSummaryAndTags]`.

**Remaining roadmap:** Full PRD Sections 7.1–7.3. Immediately next: resolve this session's connectivity item, complete article capture's manual validation, then decide between PDF/image/audio capture and embedding/semantic search.
