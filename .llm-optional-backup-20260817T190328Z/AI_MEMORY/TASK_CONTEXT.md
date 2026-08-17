# TASK_CONTEXT.md — Second Brain

> Contains ONLY the current task. Overwrite this file completely at the start of every new feature — it should never describe more than what's being worked on right now.

---

**Current Milestone:** Phase 1 (MVP). Article (URL) capture + extraction (previous step) is implemented and sandbox-validated, not yet developer-confirmed. This step is a diagnostic investigation, not a new feature — triggered by a manual-validation report during that pending confirmation.

**Current Task:** Diagnose a reported authentication verification problem: a fresh Supabase access token, independently confirmed valid by calling Supabase's own `/auth/v1/user` endpoint directly (200, correct user), was rejected by this backend's `POST /items` with `401` / `reason: "invalid_token"`, taking approximately 10.5 seconds to respond.

**What was found:**
1. **The verification mechanism itself is correct** and matches documented architecture exactly (`adr/0008-single-user-authentication.md`; `backend/src/db/auth.ts` calls `supabase.auth.getUser(token)`, the officially-supported way to ask Supabase's own Auth server to validate a token — not local JWT verification). No mismatch between code and docs here.
2. **The response code (401, not 500) proves `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` were non-empty** in the running backend process — `backend/src/db/supabase.ts` throws synchronously and immediately if either is missing, which would surface as a `500`, not a slow `401`. This rules out ".env not loaded at all" as the cause.
3. **No SDK-level retry/backoff explains the ~10.5-second delay.** Read `@supabase/auth-js`'s actual installed source directly (not assumed from docs): `getUser(jwt)` with an explicit token makes exactly one HTTP request, no retry loop, no auto-refresh path.
4. **The most likely explanation, well-supported by reading the SDK's own request-handling code:** ~10.5 seconds is consistent with Node's default `fetch` (undici) connection timeout (10 seconds) elapsing on a TCP connection attempt that never completed — i.e. the backend process's own network path to Supabase is not connecting, not Supabase actively rejecting the token (which would respond in milliseconds either way, fast-fail not slow-fail).
5. **A genuine, separate, pre-existing gap found in this codebase's own code:** `backend/src/plugins/auth.ts`'s structured log line discarded the underlying error message (`result.error`) on every auth failure, logging only the coarse `reason` category. This made it impossible to tell, from the backend's own logs, whether a given `invalid_token` meant "Supabase rejected this" versus "the request to Supabase itself failed" — exactly the ambiguity this investigation had to resolve by other means. Fixed (see Files changed).
6. **Also found, not part of this codebase:** `@supabase/auth-js` itself already prints the raw underlying network error via a bare `console.error(e)` directly to the backend process's console/stderr the moment a fetch-level failure happens (confirmed by reading `node_modules/@supabase/auth-js/dist/module/lib/fetch.js`'s `_handleRequest`) — independent of anything this repository logs. The developer should check that raw output, not just structured logs, since it likely already shows the specific underlying error (e.g. a DNS/connection failure name) for free.

**Root cause of the connectivity failure itself:** not determined from this environment — it requires the developer's own local network diagnostics (see this step's delivered response for the exact checks). This codebase's code was not found to be the cause.

**Files changed:**
- Modified: `backend/src/plugins/auth.ts` (the `request.log.warn(...)` call now includes `error: result.error` when present — no change to response status codes, response bodies, or the `reason` classification itself), `backend/src/plugins/auth.test.ts` (`fakeRequest`'s `log.warn` now captures its call args instead of being a no-op; the `invalid_token` test now asserts the exact logged object; new test for the "no underlying error" case; the `forbidden_user` test now also asserts no stray `error` key gets logged)
- Memory: `AI_MEMORY/API_SPEC.md` (new "Diagnosing a 401" note under Authentication), `AI_MEMORY/PROJECT_STATE.md` (Current Bugs, Lessons Learned — the full investigation account), `AI_MEMORY/TASK_CONTEXT.md` (this file), `AI_MEMORY/HANDOVER.md`, `AI_MEMORY/CHANGELOG.md`
- **No ADR, no new numbered Decision:** this is a diagnostic investigation plus a small logging fix, not a new architectural decision — same treatment as the earlier `removeAdditional` bug fix (logged in CHANGELOG/PROJECT_STATE only).

**Files that must NOT be modified, and were not:** `backend/src/db/auth.ts` (verification mechanism unchanged — still `supabase.auth.getUser(token)`, still calling Supabase's real Auth server), `backend/src/services/auth.ts` (the `reason`/`error` classification logic unchanged — only what gets logged downstream changed), any Supabase credentials or `.env` values, `worker/src/extraction/*`, `worker/src/jobs/stages/*` (article capture's own code — untouched, this investigation is unrelated to it), `database/migrations/*`.

**Dependencies involved:** None added, none changed.

**Current APIs:** No change to any endpoint's request/response shape. `POST /items`'s `401` response body is byte-identical to before — only server-side logging changed.

**Database tables involved:** None — no schema or data access changed.

**Expected Output:** With the fix applied, a future `401` from missing/invalid/forbidden credentials will show the underlying `error` message (when one exists) in the backend's structured logs, not just the coarse `reason`. This does not, by itself, fix the reported connectivity problem — it makes any *future* occurrence of it (or a different auth failure) immediately distinguishable from a genuine credential rejection, from the logs alone.

**Known Issues:**
- *Open, environmental, not fixed by this step:* the reported ~10.5-second delay and its underlying connectivity cause. See this step's delivered response for the specific local checks the developer should run. Not re-attempted as a code fix — nothing in this codebase was found to cause it, and the instructions for this step were explicit that a local/environmental cause should not be "fixed" with a source change.
- *Carried over, unrelated to this step:* the tagging stage's live-Anthropic-call happy path still not developer-confirmed (funded API key); article capture's own manual validation still pending (independent of this auth investigation — article capture doesn't require the developer to have gotten past this specific 401 to be validated on its own terms, but in practice the developer will need working auth to exercise `POST /items` at all, which is presumably why this surfaced during that validation attempt).

**Scope Boundaries:** Diagnosis plus one minimal, narrowly-scoped logging fix. Explicitly not done, per the developer's own instructions: no change to the verification mechanism, no replacement of Supabase auth, no disabling or bypassing of token verification, no hardcoded credentials, no change to article capture's architecture, no fake auth provider, no custom fetch timeout or retry logic added (would be a behavior change beyond "minimal," and wouldn't fix an environmental connectivity problem regardless).

**Definition of Done:**
- [x] Diagnosis complete: verification mechanism confirmed correct against documented architecture; the 401-not-500 response used to rule out "env vars entirely missing"; the SDK's actual source read directly to rule out SDK-side retries as the cause of the delay; the ~10.5s delay identified as consistent with a default Node/undici connection timeout, pointing at a network-level connectivity problem rather than a genuine credential rejection.
- [x] Minimal code fix implemented: `plugins/auth.ts` now logs the underlying `error` message when present, with tests asserting the exact logged shape in both the "has an error" and "doesn't" cases.
- [x] Full non-live test suite run and passing: **70/70** (37 backend, up from 30 pre-article-capture / 36 post-article-capture; 33 worker, unchanged by this step), zero credentials, zero network calls.
- [x] `AI_MEMORY/` updated to record the investigation and its outcome accurately — including making clear that the connectivity root cause itself remains open and environmental, not claiming it as fixed.
- [ ] **User action required:** work through the local environment checks in this step's delivered response, apply the logging fix, re-attempt `POST /items` with a real token, and share what the (now more detailed) backend log — and the raw console output — actually shows.
