# PROJECT_STATE.md — Second Brain

> Single source of truth for "where are we right now." Update this after every step, not just every feature.

**Last updated:** August 15, 2026

---

## Current Milestone
Phase 1's **third** step: article (URL) capture + extraction (PRD FR-1/FR-7), the next documented Phase 1 milestone after the LLM summary/tagging stage. Full reasoning: `adr/0011-readability-extraction-for-article-capture.md`; log entry: `DECISIONS.md` Decision #15. The LLM summary/tagging stage itself (previous session) remains implemented and sandbox-validated, with its live-Anthropic-call happy path still unconfirmed — the developer had not yet obtained funded API access as of this step; see Known Limitations, below, for the current wording on that (unchanged by this step, carried forward accurately, not re-litigated).

## Current Feature
`POST /items` now accepts a second request shape, `{ source_type: "article", source_url }`, alongside the original text shape. `worker/src/jobs/stages/extract-article-text.ts` is a new, second `PIPELINE_STAGES` entry, running *before* the existing tagging stage: for every `article`-type item, it fetches `source_url`, runs the HTML through Mozilla's Readability library (paired with `jsdom`, `worker/src/extraction/article-extractor.ts`), and writes the result's `title`/`extracted_text` back to the row (`worker/src/db/items.ts`'s new `updateItemExtraction`) before the existing tagging stage picks it up — which required **no changes at all**, since it already waits for `extracted_text` to be non-empty. Deliberately **not** implemented: JavaScript-rendered pages (plain `fetch` only sees the initial HTML), OCR, transcription, author/publish-date/hero-image capture (FR-1 mentions these; the `item` table has no columns for them, a gap predating this step). No database migration needed — `source_type: 'article'` and `source_url` were already valid since the original `item` table migration.

**A real, pre-existing bug found and fixed in the course of this step, not part of article capture itself:** Fastify's default ajv option `removeAdditional: true` was silently stripping fields `additionalProperties: false` was supposed to reject, rather than returning `400` — true since Phase 0's original text-only schema, never previously exercised by a request that would expose it. Fixed with `removeAdditional: false` in `backend/src/index.ts` and the test suite's own equivalent Fastify instantiation. See Lessons Learned, below, for the full account of how this was found.

**Validation status:** Sandbox-validated only — typecheck, build, and the full test suite green in the AI's own sandbox copy of this repo, entirely credential-free (no `SUPABASE_*`/`REDIS_URL`/`LLM_API_KEY` set anywhere), including 4 tests that run real Readability/jsdom parsing against real (small) HTML fixtures — no network involved, since the fixtures are inline strings, not fetched. **Not yet developer-confirmed on a real machine** — this step has not yet been through the developer's own manual validation the way the previous two steps were.

## Overall Progress
**Phase 0: 100%, confirmed complete.** Phase 1: capture pipeline foundation confirmed complete; LLM tagging stage implemented (live-call happy path still externally blocked, see above); article capture + extraction implemented this session (sandbox-validated, not yet developer-confirmed). Remaining Phase 1 work per PRD Section 7.1: PDF/image/audio capture (extraction, OCR, transcription depending on source type), vector embedding + semantic search, RAG chat with citations, item list/grid UI.

## Folder Structure
Confirmed in `ARCHITECTURE.md` Section 2, now including this session's addition: `worker/src/extraction/` (article/URL content extraction, alongside the existing `worker/src/llm/`). `frontend/` remains scaffolded only — no real feature code yet.

## Architecture Overview
See `ARCHITECTURE.md`, especially Section 6 (AI Pipeline, now covering both real stages) and Section 7 (Queue System, `PIPELINE_STAGES` now has two entries in a meaningful order). Source of truth for feature scope is the PRD (`PRD/second-brain-app-PRD.md`).

## Status by layer
| Layer | Status |
|---|---|
| Frontend | Scaffolded (Next.js + Tailwind + PWA manifest, placeholder page) — no real UI yet, no login UI |
| Backend | `GET /health` (unauthenticated), `POST`/`GET /items` (authenticated, layered, enqueues processing). **This session:** `POST /items` accepts a second request shape (article/URL capture); a pre-existing validation bug fixed (see Current Feature) |
| Worker | Item lifecycle (`processing` → `ready`/`failed`) confirmed working end-to-end against real Supabase + Redis. Two real pipeline stages now: LLM summary/tagging (previous session), article extraction (**this session**, sandbox-validated only). OCR/transcription/embedding still future Phase 1 steps |
| AI pipeline (tagging/embedding/chat) | **Tagging & summarization: implemented, pipeline wiring developer-confirmed; live-call happy path externally blocked** (no funded API key yet — unchanged from previous session). **Article extraction: implemented this session, sandbox-validated only, not yet developer-confirmed.** Embedding and chat: not started |
| Database | `item` table confirmed applied; no schema change this session — `source_type: 'article'`/`source_url` were already valid, now actually used |
| Deployment | Not started (not needed until Phase 1+ — see `ARCHITECTURE.md` Section 9) |

## Completed Features
**Phase 0, developer-confirmed complete.** **Capture pipeline foundation, developer-confirmed complete.** **LLM summary & tagging pipeline stage — implementation complete, sandbox-validated, pipeline wiring developer-confirmed; live-call happy path still externally blocked** (unchanged from previous session — see Known Limitations). **Article (URL) capture + extraction — implementation complete, sandbox-validated this session.** Not yet developer-confirmed on a real machine.

## Pending Features
Everything Phase 1 still needs per PRD Section 7.1, none of it built yet: PDF/image/audio capture (extraction, OCR, transcription), vector embedding + semantic search, RAG chat with citations, item list/grid UI, category/project suggestion (FR-11(c) — blocked on the Phase 2 `project` table), JavaScript-rendered-page extraction (see `DATABASE_SCHEMA.md` → Known Limitations). See `TASK_CONTEXT.md` → Scope Boundaries for what was deliberately excluded from this specific step.

## Current Bugs
None open. One found and fixed this session (a real, pre-existing bug this step's own testing surfaced — see Current Feature and Lessons Learned).

## Known Limitations
- **Live LLM call still not developer-confirmed — external blocker, not a defect, unchanged from the previous session.** The developer had not yet obtained a funded Anthropic API key as of that session's feedback. Manual testing confirmed the pipeline correctly reaches and invokes the LLM integration; the live call itself has not been confirmed to complete successfully. Nothing about this step changes that status — carried forward here accurately rather than re-described. See `TASK_CONTEXT.md` → Definition of Done for the exact unchecked item, and the previous CHANGELOG entries for the full history.
- **No JavaScript rendering for article extraction** (this session — `adr/0011-readability-extraction-for-article-capture.md`). A plain `fetch` only sees a page's initial HTML response; pages whose readable content is built client-side won't extract well or at all. Headless-browser rendering is the documented future fix if this proves to matter in practice — not built.
- **No author/publish-date/hero-image capture** (this session). FR-1 mentions extracting these for URL captures; the `item` table has no columns for them (only `title`) — a schema/FR gap that predates this step and isn't fixed by it.
- **Minimal SSRF posture for article extraction** (this session). Only an http/https protocol allowlist — no private/loopback IP-range defense, no DNS-rebinding protection. Reasonable for a single-user tool fetching only URLs its one authenticated user submitted; a real gap if that threat model ever changes. See `adr/0011`'s Tradeoffs.
- **No reconciliation sweep for stuck items.** If a `process-item` job is lost entirely (Redis restart without persistence, worker crash before BullMQ's stalled-job detection), the item is left at `status: "processing"` forever with nothing currently checking for it. `item_status_idx` exists and is the natural index for a future periodic sweep — not built yet. See `DATABASE_SCHEMA.md` → Known Limitations and `adr/0009-capture-pipeline-job-architecture.md` → Consequences.
- **No chunking for long `extracted_text`.** The summary/tagging stage truncates input to 12,000 characters before sending it to the LLM — a genuinely long captured or extracted text gets a summary based only on its first ~12,000 characters. See `DATABASE_SCHEMA.md` → Known Limitations and `adr/0010-llm-provider-for-tagging-and-summarization.md` → Tradeoffs.
- **Enqueue failures are invisible to the client.** If a job fails to enqueue after a successful item insert, `POST /items` still returns `201` (per PRD Section 9 — never lose the raw captured item) and the failure is only logged server-side.
- `item.user_id` is application-enforced but not yet database-enforced (nullable column). No login UI exists yet (Phase 1 frontend work) — see `API_SPEC.md` → Authentication for how to get a token manually.

## Environment Variables
`.env.example` at the repo root. **No changes this session** — article extraction needs no new environment variable (it fetches user-submitted URLs directly, no API key involved). Unchanged from previous session: `LLM_API_KEY` (load-bearing), `LLM_MODEL` (optional), `REDIS_URL`, `SUPABASE_*`, `AUTH_ALLOWED_EMAIL`, `DATABASE_URL`, `PORT`. Still reserved, not yet used: `TRANSCRIPTION_API_KEY`.

## Installed Dependencies
**New this session, `worker/` only:** `@mozilla/readability` (^0.6.0) and `jsdom` (^30.0.1) as runtime dependencies, `@types/jsdom` (^30.0.0) as a dev dependency — see `adr/0011-readability-extraction-for-article-capture.md` → Alternatives Considered for why this step used a real parsing library rather than repeating `adr/0010`'s "no new dependency" approach. No new dependency for the network-fetching side — the extractor uses the same built-in global `fetch` the LLM client already uses. `backend/` and `frontend/` unchanged.

## Current Branch
`main` (confirm exact branch name locally with `git branch`).

## Build Status
Sandbox-validated this session, in the AI's own copy of this repository: `npm run typecheck` (all 4 workspaces clean), `npm run build` (all 4 workspaces clean), `npm run test` — **69/69 passing** (36 backend, up from 30; 33 worker, up from 20), all run with no `LLM_API_KEY`/`SUPABASE_*`/`REDIS_URL` set anywhere in the sandbox. **None of this session's work has been confirmed on the developer's actual machine yet.** Node v22 in-sandbox vs. the developer's actual Node version — not expected to matter for this code.

## Last Successful Test
Sandbox only, this session: 69/69 total. Backend (36, up from 30): 5 new route tests (unsupported source type — renamed from the old "Phase 0 restriction" framing, article missing `source_url`, mixing fields both directions, article happy path) plus 2 new service tests (article row-building, article still enqueues). Worker (33, up from 20): `extraction/article-extractor.test.ts` (4, new — real Readability/jsdom against real HTML fixtures, no network), `jobs/stages/extract-article-text.test.ts` (9, new — fakes only), `jobs/process-item.test.ts` (+1 — a network-free `PIPELINE_STAGES` wiring/ordering check). Zero network calls anywhere in either suite. Not yet reconfirmed on the developer's machine.

## Next Milestone
Developer confirms this session's work locally (commands in this step's delivered response), including a manual test that actually submits a real URL and checks the extracted content — this is the first step where a manual test can be fully completed *without* the funded-API-key blocker that still affects the tagging stage's own live-call confirmation (extraction needs no API key; only the *tagging* stage that runs after it does). Once confirmed, the next Phase 1 step is still undecided among: PDF/image/audio capture (extraction, OCR, transcription), or moving toward embedding/semantic search now that article capture gives a second real source type. Not planned in detail yet, deliberately left for its own future step.

## Important Decisions
See `DECISIONS.md`, and `adr/` for the decisions substantial enough to have a full standalone record (including this session's `adr/0011-readability-extraction-for-article-capture.md`).

## Lessons Learned
**The test script bug (previous session):** an unquoted glob in `package.json`'s `test` script was being expanded by the shell itself (non-recursively) rather than passed through to Node's own recursive glob, silently skipping any test file nested more than one directory deep. Fixed by quoting the glob. Full account preserved in this file's git history / the CHANGELOG entry for that session — not repeated in full here to keep this file focused on the current step, per this file's own stated purpose.

**Recording "reached the integration" vs. "validated the integration" as genuinely different states (previous session):** established the discipline of distinguishing "the pipeline correctly invokes an external integration" from "a live call to that integration has actually succeeded" as two separate, separately-tracked claims, after the developer's own manual-validation feedback made the distinction concrete for the LLM stage. That discipline is what this file's wording above (Current Milestone, Known Limitations) continues to follow for the *tagging* stage's still-open item — it isn't re-argued here, just kept consistent.

**The `removeAdditional` bug (this session):** building this step's `oneOf`-based two-shape validation (`backend/src/routes/items.ts`) surfaced a real, pre-existing bug: Fastify's default ajv configuration (`removeAdditional: true`, set by `@fastify/ajv-compiler`) silently *mutates* the parsed request body — stripping any field a schema's `additionalProperties: false` doesn't recognize — rather than rejecting the request outright. Discovered by direct empirical testing, not by reading documentation: a synthetic Fastify route with the new `oneOf` schema, given a payload mixing fields from both shapes, returned `201` with a body silently missing the fields that should have made it invalid. Isolating the cause required testing three layers separately — plain `ajv` (v6, hoisted at the repo root) correctly rejected the same schema+payload; the *actual* ajv v8.20.0 instance Fastify uses internally (found via `@fastify/ajv-compiler`'s own `node_modules`), compiled directly, also correctly rejected it; only going through an actual Fastify route reproduced the bug — which pointed straight at Fastify's own default ajv *options*, not ajv itself, confirmed by grepping `@fastify/ajv-compiler`'s source for its default option set. This also meant the *original*, Phase-0-era, text-only schema had the identical latent bug the whole time — its own code comment's claim that extra fields are "rejected, not silently dropped" had never actually been true, just never tested against a payload that would expose it. Fixed with one Fastify instantiation option (`removeAdditional: false`), applied both in `backend/src/index.ts` (production) and the test suite's own separate `Fastify()` call in `items.test.ts` (which does not go through `index.ts`'s `buildServer()`, and so needed the identical fix applied a second time to actually be covered by tests). General lesson: a schema that *reads* as strict (`additionalProperties: false`) is only as strict as the validator's actual runtime configuration — worth confirming empirically, especially after a framework upgrade or when composing schemas with `oneOf`/`anyOf`, rather than trusting what the schema shape alone implies.
