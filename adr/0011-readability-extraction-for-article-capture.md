# ADR-0011: Readability-Based Extraction for Article (URL) Capture

## Status

Accepted

## Date

2026-08-15

## Context

The capture pipeline foundation (`adr/0009-capture-pipeline-job-architecture.md`) and the first real `PIPELINE_STAGES` entry (`adr/0010-llm-provider-for-tagging-and-summarization.md`) both worked exclusively with text captures — `POST /items` accepted only `{ source_type: "text", text }`, and the LLM summary/tagging stage simply ran against whatever `extracted_text` a text item already had at creation time. PRD Section 7.1 (Phase 1/MVP scope) lists "Manual capture: paste a URL, paste text, upload a file" and "Auto-processing pipeline: extract text (articles)..." as MVP requirements; FR-1 ("User can paste a URL and the system fetches + extracts the main readable content") and FR-7 ("For articles/web pages — extract clean text (strip ads/nav) using a readability-style parser") had been documented since the PRD's original draft but never implemented. `AI_MEMORY/API_SPEC.md`'s own `POST /items` entry said so explicitly: "Phase 0 scope: text captures only — URL/file capture is Phase 1." The database schema already anticipated this — `item.source_type`'s check constraint (`database/migrations/0001_create_item_table.sql`) has allowed `'article'` since the very first migration, and `item.source_url` has existed, nullable, the whole time.

PRD Section 10's documented capture flow describes extraction happening as a distinct step inside the worker, after item creation and before the LLM tagging step: "1. Frontend sends URL/file/text to backend → backend creates a record (status: "processing") → enqueues a job. 2. A worker extracts content (readability parser / OCR / transcription depending on type). 3. Worker calls the LLM to generate summary + tags..." This matches this project's existing `PIPELINE_STAGES` architecture directly — extraction is meant to be a *stage*, not something the backend does synchronously before responding to the capture request.

## Problem

How should article (URL) capture actually turn a web page into clean, storable article text — and specifically, does that extraction logic warrant a real parsing library, or can it be done with the same "call an API directly, no SDK" minimalism `adr/0010` used for the LLM client?

## Decision

Article extraction is implemented as a new pipeline stage, `worker/src/jobs/stages/extract-article-text.ts`, running *before* `generateSummaryAndTags` in `PIPELINE_STAGES`. It fetches the item's `source_url` (via the global `fetch`, no new HTTP client dependency), then hands the resulting HTML to [Mozilla's own Readability library](https://github.com/mozilla/readability) — the same engine behind Firefox's actual Reader Mode — paired with `jsdom` to give it a DOM to operate on (Readability requires a `document`, not a raw HTML string; it doesn't ship its own HTML parser). The result's `title` and `textContent` are written to `item.title`/`item.extracted_text` via a new `updateItemExtraction` repository method, structured identically to `generateSummaryAndTags`'s existing `updateItemContent`. Because that stage already no-ops until `extracted_text` is non-empty, no change was needed to it at all — extraction fills in the field the tagging stage was already waiting on.

Two new runtime dependencies were added to `worker/package.json`: `@mozilla/readability` and `jsdom` (plus `@types/jsdom` as a dev dependency). `source_url` protocol is restricted to `http:`/`https:` before any fetch is attempted; HTML larger than 5,000,000 characters is rejected outright rather than parsed, as a simple cost/memory-safety bound.

## Alternatives Considered

### Hand-rolled HTML stripping (regex or a minimal tag-stripper, no dedicated library)

Would have kept `adr/0010`'s "smaller, more boring, no new dependency" precedent intact. Rejected because FR-7 doesn't just ask for "some text from the page" — it specifically asks to "strip ads/nav" and produce "clean" content, which is precisely the hard part a naive stripper does badly: it has no way to distinguish an article's actual body from a page's navigation, sidebar, related-links widget, comment section, or footer, all of which are just as much "text on the page" as the article itself. A lesser implementation here wouldn't just be a smaller version of FR-7 — it would fail the requirement's actual point while appearing to satisfy it. Unlike the LLM client (`adr/0010`), where the SDK would have been overkill for one simple API call, here there's no equivalent "one simple call" to hand-roll: turning arbitrary page HTML into clean article text *is* the task, not incidental plumbing around it.

### A different readability-style library (e.g., `unfluff`, `defuddle`, `article-extractor`)

Several exist. Mozilla's Readability was chosen specifically because the PRD itself names it (Section 12: "a readability-style library (e.g., Mozilla Readability) for web articles"), it's the same, actively-maintained engine actually shipping in Firefox today (not an abandoned or hobby project), and it has no dependency requirements beyond a DOM implementation — which this project needs anyway for the `jsdom` pairing. No other alternative offered a clear enough advantage to override the PRD's own explicit recommendation.

### A hosted extraction API/service (e.g., Mercury Parser's successor services, a third-party "readability as a service" API)

Would remove the `jsdom` dependency entirely and offload extraction quality to a maintained external service. Rejected: it would add a second external API dependency (alongside Anthropic's) with its own cost, another API key to manage, and — for a single-user personal tool capturing pages the user already has direct access to — no clear benefit over running a well-established open-source library locally. `adr/0010`'s LLM provider choice was justified partly by "genuinely hard, needs a real model"; extraction from already-fetched HTML has no equivalent reason to leave the process.

### Headless-browser rendering (Puppeteer/Playwright) before extraction

Would handle JavaScript-rendered pages that plain `fetch` + static-HTML parsing can't — a real gap this decision doesn't close (see Consequences). Rejected for this step: a headless browser is a substantially heavier dependency (a bundled Chromium binary) for a capability FR-7 doesn't explicitly ask for, and PRD Section 17's cost-control NFR points toward the lighter approach as the default, with the heavier one available to reach for later if JS-rendered pages turn out to be a common real-world capture target.

## Consequences

`POST /items` now accepts a second, genuinely different request shape (`{ source_type: "article", source_url }`) alongside the original text-only one — `shared/src/types/item.ts`'s `CreateItemInput`, `backend/src/db/items.ts`'s `NewItemRow`, and `backend/src/routes/items.ts`'s JSON Schema all changed to express "exactly one of these two shapes," not an incremental extension of the old one. No database migration was needed — `source_type: 'article'` and `source_url` have been valid since `0001_create_item_table.sql`. `worker/`'s dependency footprint grows for the first time since the LLM client shipped without adding one; this is a deliberate exception to that step's minimalism, justified above, not a reversal of the general Dependency Policy.

**A genuine pre-existing bug surfaced while building this step's schema validation, unrelated to article capture itself:** Fastify's default ajv configuration (`removeAdditional: true`, set by `@fastify/ajv-compiler`) silently *strips* fields that a schema's `additionalProperties: false` was supposed to reject, rather than rejecting the request outright. This was already true for the original text-only `POST /items` schema — its own code comment ("anything else in the body... is rejected, not silently dropped") had been inaccurate since Phase 0, just never exercised by a request that would expose it. It became impossible to ignore once this step's `oneOf`-based two-shape validation needed genuine rejection to distinguish the two request shapes at all. Fixed by setting `removeAdditional: false` in `backend/src/index.ts`'s Fastify instance (and in the test suite's own equivalent instantiation) — see `AI_MEMORY/CHANGELOG.md` for the full account of how this was found and confirmed.

Every future non-text source type (pdf, image, audio, video) will need the same treatment this decision gives article capture: a new `CreateItemInput`/`NewItemRow` variant, a new schema branch, and its own extraction-equivalent `PIPELINE_STAGES` entry. This ADR's shape (extractor interface + real implementation + pure parsing function, stage that no-ops for every source type it doesn't handle) is the template for those, the same way `adr/0010`'s shape became the template this decision itself followed for the LLM-calling side of things.

## Tradeoffs

**Benefits:**
- FR-1/FR-7 are now genuinely implemented, not approximated — Readability is the same engine used in production by Firefox, tested directly against real HTML fixtures (not just fakes) in `article-extractor.test.ts`.
- No new dependency for the network-fetching side — `fetch` is already how this project's LLM client talks to Anthropic; the same "no new HTTP client" reasoning applies here.
- The extraction stage's own logic (`extract-article-text.ts`) required *zero* changes to the existing tagging stage to compose correctly — direct validation that `adr/0009`'s "stages are ordinary functions pushed onto an array" design holds up under a second real stage with a genuine ordering dependency on the first.

**Drawbacks:**
- `jsdom` is a comparatively heavy dependency (it implements a substantial subset of the browser DOM/HTML parsing spec in pure JS) for what amounts to "give Readability something to operate on." Accepted because Readability's own documented, intended usage pairs it with `jsdom` specifically — this isn't an unusual or roundabout way to use it.
- **No JavaScript rendering.** Pages that build their actual readable content client-side (many modern single-page-app-style blogs, some paywalled/gated sites) will not extract well, or at all, from a plain `fetch` of the initial HTML — Readability can only work with what's actually in the response body. A real, current gap, not silently accepted as fine: tracked in `AI_MEMORY/DATABASE_SCHEMA.md` and `TASK_CONTEXT.md` as a known limitation, with headless-browser rendering (rejected above) as the natural future fix if it proves to matter in practice.
- **Minimal SSRF posture.** The http/https protocol check rejects the obviously wrong schemes (`file:`, `ftp:`, etc.) but does nothing to prevent a URL from resolving to a loopback or private/internal address (no IP-range allowlist/denylist, no DNS-rebinding protection). Reasonable for a single-user tool that only ever fetches a URL its one authenticated user explicitly submitted, but a real gap if this codebase's threat model ever changes (multi-user, or capture requests from a less-trusted source than the account owner themself).
- **No content-length header check before downloading.** The 5MB cap is enforced only after the full response body has already been read into memory (`response.text()`), not by inspecting a `Content-Length` header first and aborting early — a server that lies about its content length, or one that doesn't send the header at all, isn't caught until the whole body is already in memory. A deliberately simple first pass, not the most defensive possible implementation.

## Related ADRs

Builds directly on [ADR-0009](0009-capture-pipeline-job-architecture.md) (the `PIPELINE_STAGES` extension point this is the second entry in) and follows the DI/testability shape [ADR-0010](0010-llm-provider-for-tagging-and-summarization.md) established for the first real stage. No ADR supersedes or is superseded by this one.

## References

`AI_MEMORY/DECISIONS.md` Decision #15 (this decision's chronological log entry). `AI_MEMORY/ARCHITECTURE.md` Section 6 (AI Pipeline). PRD Section 8.1 (FR-1), Section 8.2 (FR-7), Section 10 (capture flow), Section 12 (tech stack recommendation, naming Mozilla Readability directly). `worker/src/extraction/article-extractor.ts` and `worker/src/jobs/stages/extract-article-text.ts` for the implementation. Mozilla Readability: https://github.com/mozilla/readability. jsdom: https://github.com/jsdom/jsdom.
