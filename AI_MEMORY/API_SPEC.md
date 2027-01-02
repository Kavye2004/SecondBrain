## Part 18.2 · Editable flashcards

POST /flashcards takes {item,cmd} with X-Workspace and the web session. The proxy sends cmd to POST /items/:id/flashcards with bearer authentication. Commands are get, save with revision, optional id, front, back and anchor, and delete with id and revision. Returns revision and cards. Conflicts return 409, invalid or duplicate evidence and deck limits return 422, unavailable sources return 404. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

No quiz endpoint. The reader uses the existing authenticated content request. Once content is open, question selection, marking and retry run in browser memory. Opening evidence uses the existing substring and timestamp checks. [Guide](../docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

No API change. The Share submit handler and button share the same eligibility rule. Empty, title-only and invalid drafts do not post. Filter and Quick open operate across all loaded catalog items. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

GET /share checks the account and renders review. POST /share/incoming is a navigation target. Without a worker it returns a 303 to manual entry. Confirmed items use saveClip or POST /upload with the existing workspace check. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

GET /clip renders a signed-in review. The fragment identifies an extension and a one-use draft. saveClip checks the current workspace before calling capture. POST /upload checks X-SB-Workspace when provided. Existing uploads remain compatible. No extension bearer token or public ingestion API. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

Chat request style.mode optionally accepts auto, direct or teach. This applies to general, selected, project and linked requests. It is independent of selection.mode. POST /chat/style still accepts only saved detail and format. Mode is transient and never stored as an account setting. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

POST /chat/style accepts {op:"get"} or {op:"save",revision,style}. It returns {revision,style}. Invalid commands return 400, stale revisions 409 and unavailable storage 503. Chat requests can include optional style with detail (brief/deep) and format (bullets/paragraphs). Omitted keys leave the respective setting automatic. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

POST /export-data forwards to POST /workspace/export. All commands require a boolean trash flag. Index returns the workspace manifest. Chat uses id. Item uses id, bin and vectors. File uses id and bin, returning binary data plus X-Original-Ext. Missing records return 404. No owner or object path is accepted from clients. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

POST /duplicate-data → POST /items/duplicates. List accepts filter (all, exact, similar, kept) and a zero-based offset. Keep and reopen require ordered IDs a and b plus stamp. Move also needs id from that pair. Stale selections return HTTP 409. No permanent deletion endpoint here. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

POST /trash-data forwards to POST /items/trash. Commands are list (q, offset), move (id), restore (id, ticket) and purge (id, ticket). DELETE /items/:id now moves to Trash. List pages contain up to 40 metadata rows. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

POST /chat/context send accepts an optional once count. The final once IDs are one-message references. The preceding IDs must match existing saved links on an existing target. Untrusted requests cannot directly prepare or finish writes. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

POST /chat/context accepts preview, suggest, apply and send through authenticated chat actions. Clients supply target and source IDs. Apply requires the preview stamp. Send includes the expected project UUID or null. Only the backend may prepare or finish. History adds contextIds, contextProject and a linked trace per combined reply. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

The existing POST /collection-data and authenticated POST /collections accept drop, drop-new and undo-drop. All take entry as a UUID and kind as files or chats. Supply id for an existing collection, name for a new one and id plus receipt for Undo. Keep the owner server-derived. The response contains the updated board and either a receipt for a fresh link or duplicate=true for an existing one. A changed selection returns 409. The original picker keeps its original commands. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

POST /item-metadata validates X-Workspace and forwards to authenticated POST /items/metadata. Both require JSON and use private no-store responses. Read accepts op=read and id. Edit takes op=edit, id, version and one or both fields. Omit to retain, null to restore, empty string or array to protect a blank. The server supplies p_owner. Expect 400 for invalid fields, 404 for unavailable items, 409 for stale edits and 503 for setup or service problems. Never retry a stale write automatically. [Guide](../docs/part15-6.md)

## Part 15.5 · Collections

POST /collection-data verifies the current workspace, validates a command and forwards it to authenticated POST /collections. Both return private, no-store responses. Commands are list, create, rename, add, remove, archive and restore. The backend supplies the owner. The shared validator accepts only exact fields and at most 100 file and chat IDs combined. A create also accepts two empty arrays. The response includes changed, groups and chat labels. [Guide](../docs/part15-5.md)

## Part 15 · Projects and subprojects

Next POST /project-data validates X-Workspace and forwards to bearer-authenticated POST /projects. Supported operations are list, create, rename, move, trash, restore, files, chats and search. A write returns the owner board. Files and chats accept 1–100 unique IDs and nullable parent. Search takes id, nested and query. Chat accepts a project object with id and nested, mutually exclusive with selection. A project answer includes the sessionId and project stamp. Missing scopes fail closed. [Guide](../docs/part15.md)

## Part 14.4 · References and comparison evidence

POST /references accepts exactly mode (doi or title), value (canonical public query) and consent true. The Next proxy verifies X-Workspace against the session and the backend requires bearer authentication. Success returns rows with doi, title, authors, year, journal, publisher and notice. An empty array indicates no match. Errors include 400 malformed or unapproved, 401 unauthenticated, 413 oversized, 429 throttled and 503 registry unavailable. Responses use private, no-store. No item ID is required or permitted. [Guide](../docs/part14-4.md)

## Part 14.3 · Chapter notes and deeper explanations

Authenticated POST /items/:id/study accepts action chapter with zero-based index and optional revision. Response includes outline, notes, total, printed, title, part, index, revision and ai. Action teach requires index and revision and returns lesson, index and revision. The Next /study proxy adds session authorization after checking X-Workspace. Reject foreign items (404), stale content (409), missing text (422), disabled AI (403), busy model (429) or unavailable lesson (503). Responses use private, no-store. [Guide](../docs/part14-3.md)

## Part 14.2.1 · Chat and workspace controls

No endpoint or schema change. The rail uses the existing owner-scoped list request in 50-row pages. Search sends a trimmed query of at most 120 characters after a short delay. Responses from superseded searches are discarded. [Guide](../docs/part14-2-1.md)

## Part 14.2 · Selected-source chat

POST /chat and POST /chat/sessions/:id/messages accept optional selection containing mode ask or compare and a unique array ids of canonical lowercase UUIDs. Ask requires 1–5, Compare 2–5. Omit selection to use the whole library. Scoped results include selection, even on abstention. Invalid input returns 400. Missing or unready items and missing indexes return 409 with SELECTION_UNAVAILABLE or SELECTION_NOT_INDEXED. History retains the scope in the result. [Mac guide](../docs/part14-2.md) · [Part 15 hierarchy](../docs/part15-projects.md)

## Part 14.1 · Study one saved source

POST /items/:id/study accepts action guide with optional page, query and revision or action explain with index and revision. Zero-based guide pages contain at most six passages. Returns a revision, counts and an AI availability flag. The explain response carries the selected index, revision and lesson. The frontend POST /study requires the workspace header and adds the bearer on the server. Errors include 400 invalid, 401 unauthenticated, 403 AI disabled, 404 inaccessible, 409 stale or pending, 422 empty, 429 busy and 503 unavailable. [Guide](../docs/part14-1.md)

## Part 13.1 · Local transcription

POST /items/audio retains 1 MiB. WAV stays at 30 seconds and M4A now accepts up to 120 decoded seconds at the worker. MP4 and MOV are local command inputs only.

## Part 12.1D · Profile editing

PATCH /account/profile accepts first_name, nullable last_name and username. The session supplies the owner. Returns 200, 400, 401, 404 for missing profile, 409 for reservation conflicts or 503 on service failure.

# API_SPEC.md — Second Brain

> Complete API documentation. Every endpoint needs: Purpose, Request, Response, Validation, Authentication, Possible Errors, Status Codes, Examples. Fill each section in as it's actually implemented — this is a draft skeleton pulled from PRD Section 13.

---

## Authentication — Implemented (Phase 0 — August 6, 2026)
Full design reasoning: `adr/0008-single-user-authentication.md` and `AI_MEMORY/DECISIONS.md` Decision #12. This section covers only what a caller needs to know to use a protected endpoint.

**Every endpoint marked "Auth: Required" below needs:**
```
Authorization: Bearer <supabase-access-token>
```

**Getting a token (no login UI exists yet — Phase 1):**
- Supabase Dashboard → Authentication → Users → create the one account, then use "Generate link"/the dashboard's own sign-in, **or**
- Call Supabase's own endpoint directly:
```
curl -X POST '<SUPABASE_URL>/auth/v1/token?grant_type=password' \
  -H "apikey: <SUPABASE_ANON_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"yourpassword"}'
```
  The response's `access_token` is what goes in the `Authorization` header above. This backend never sees the anon key or the password — token issuance is entirely Supabase's job (see the ADR's "Alternatives Considered" for why there's no `POST /auth/login` on this backend).

**Failure response (401), identical shape for every protected endpoint, regardless of which of the three reasons caused it (missing header, invalid/expired token, or a valid token for an account that isn't the allowed single user):**
```json
{ "error": { "code": "UNAUTHORIZED", "message": "Missing, invalid, or unauthorized credentials. Expected: Authorization: Bearer <token>." } }
```

**Diagnosing a 401 when the token itself is genuinely valid:** the response body above is deliberately generic on the wire (see the ADR — that's on purpose, not a gap). Server-side, `backend/src/plugins/auth.ts` logs a `reason` (`missing_token` / `invalid_token` / `forbidden_user`) plus, as of August 15, 2026, the underlying `error` message when one exists — check the backend's own logs first. A `reason: "invalid_token"` with an `error` message like `"fetch failed"` means the backend's own request *to Supabase's Auth server* failed — a network/connectivity problem between the backend process and Supabase, not Supabase rejecting the token — and is typically slow (several seconds) rather than the near-instant response a genuine rejection produces. Compare that against an `error` message that's actually one of Supabase's own rejection texts (e.g., referencing an expired or malformed JWT), which returns fast. See `AI_MEMORY/PROJECT_STATE.md` → Lessons Learned for the full diagnostic account of one such case, including why `supabase.auth.getUser()`'s own SDK also prints the raw underlying error via `console.error` directly to the backend process's console on a network failure — worth checking that raw output too, not just the structured log line, since it carries more detail (e.g. the specific DNS/connection error) than what gets forwarded into the structured `error` field.

**Single-user enforcement:** primarily, disable sign-ups on the Supabase project (dashboard setting, outside this repo). Optionally, set `AUTH_ALLOWED_EMAIL` in `.env` to also reject any *other* valid Supabase Auth account at the application level — see `.env.example`.

---

## `POST /items` — Implemented (Phase 0 text-only — July 20, 2026; auth added August 6, 2026; enqueues processing as of August 8, 2026; article/URL capture added August 15, 2026)
**Purpose:** Create a new item. Two accepted request shapes as of this step (see `adr/0011-readability-extraction-for-article-capture.md`): a text capture and an article (URL) capture. PDF capture uses the multipart endpoint below.

**Request (text):** `application/json`
```json
{ "source_type": "text", "text": "the pasted text" }
```
`source_type` must be exactly `"text"`; `text` must be a non-empty string.

**Request (article):** `application/json`
```json
{ "source_type": "article", "source_url": "https://example.com/some-post" }
```
`source_type` must be exactly `"article"`; `source_url` must be a non-empty string. Deeper URL validation (well-formedness, http/https-only) happens in the worker's extraction stage, not here — a malformed or unreachable URL is a *processing failure* (item created, then marked `"failed"`), the same as any other pipeline failure, not a `400` at capture time. See `adr/0011`'s Decision for why that split is deliberate.

**Mutual exclusivity, both directions:** each shape is validated as its own closed schema (`oneOf`, each branch `additionalProperties: false`) — sending `source_url` alongside `source_type: "text"`, or `text` alongside `source_type: "article"`, matches neither shape and is rejected with `400`, not silently merged or partially accepted. This — and the original single-shape schema's own `additionalProperties: false` — genuinely rejects unexpected fields with `400` as of this step; **before this step, it did not** (see the note on the `removeAdditional` fix, below) — this section's own wording used to claim behavior that wasn't actually true.

**Response (201):** the full inserted `item` row (`Item` type from `shared/`), reflecting its state *at creation* — before the worker has had a chance to run. Text example:
```json
{
  "id": "…", "user_id": "…", "source_type": "text",
  "source_url": null, "raw_file_ref": null, "title": null,
  "extracted_text": "the pasted text", "summary": null, "tags": [],
  "project_id": null, "created_at": "2026-08-08T…", "status": "processing"
}
```
Article example — note `extracted_text` and `title` both start `null`; the worker's extraction stage fills them in, same as `summary`/`tags` get filled in later for every item type:
```json
{
  "id": "…", "user_id": "…", "source_type": "article",
  "source_url": "https://example.com/some-post", "raw_file_ref": null, "title": null,
  "extracted_text": null, "summary": null, "tags": [],
  "project_id": null, "created_at": "2026-08-15T…", "status": "processing"
}
```
`user_id` is the authenticated caller's Supabase Auth id (see Authentication, above) — taken from the verified token, never from the request body. `status` starts at `"processing"` and, per Decision #13, immediately gets enqueued to `worker/` for processing. As of Decision #15 (August 15, 2026), an article item gets `extracted_text`/`title` filled in first, by fetching `source_url` and running it through a readability parser (`adr/0011-readability-extraction-for-article-capture.md`) — this always runs, independent of any LLM credentials. As of Decision #14 (August 12, 2026) and Decision #16 (August 17, 2026: LLM enrichment made optional), the worker's pipeline *additionally* calls an LLM to fill in `summary` and `tags` (`adr/0010-llm-provider-for-tagging-and-summarization.md`) **only if `LLM_API_KEY` is configured** — if it isn't, that step is silently skipped (no error, no failed item) and `summary`/`tags` stay `null`/`[]`. So a `GET /items` call on an article item, once `status` is `"ready"`, should always show non-null `extracted_text` and `title` (if the page had a detectable one) — but `summary`/`tags` are only populated if the deployment has a funded Anthropic key; otherwise they remain empty *by design*, not as a sign of failure. `project_id` is **not** filled in by any stage — see `adr/0010` for why (no category-suggestion logic exists yet). Text items never get a `title` (not requested by FR-11 for that source type). Extraction currently only runs a plain `fetch` against `source_url` — pages whose readable content is built client-side with JavaScript won't extract well; see `adr/0011`'s Tradeoffs. OCR, transcription, and embedding are still future Phase 1 steps.

**A real, pre-existing validation bug found and fixed this step, not specific to article capture:** Fastify's default ajv option `removeAdditional: true` was silently *stripping* fields `additionalProperties: false` was supposed to reject, rather than returning `400` for them — true since this endpoint's original Phase 0 text-only schema, never previously exercised by a request that would expose it (nothing had ever sent `text` capture with an extra field before this step's own testing tried it). Fixed by setting `removeAdditional: false` on the Fastify instance (`backend/src/index.ts`). Before this fix, e.g. `{ "source_type": "text", "text": "hello", "source_url": "https://sneaky.example.com" }` would have silently had `source_url` stripped and still returned `201` — not the `400` this document, and the route's own code comment, had always claimed. See `AI_MEMORY/CHANGELOG.md` for the full account of how this was found.

**Enqueue failure never fails this request** (PRD Section 9 — never lose the raw captured item): if the processing job fails to enqueue, this still returns `201` with the item exactly as shown above; the failure is logged server-side only (`backend/src/routes/items.ts`), not surfaced in the response. There is currently no client-visible way to tell that this happened — the item is simply left at `status: "processing"` indefinitely (see `DATABASE_SCHEMA.md` → Known Limitations on the not-yet-built reconciliation sweep for exactly this case).
**Validation:** Fastify JSON Schema on the route (`backend/src/routes/items.ts`) — no separate validation library. See Decision #11. Auth runs as a `preHandler`, which Fastify executes *after* schema validation — so a request with both a missing/invalid body and no `Authorization` header gets `400`, not `401`. Accepted default for a single-developer local tool; see `adr/0008-single-user-authentication.md`.
**Auth:** Required — see Authentication, above.
**Possible Errors:** `400` (schema validation — missing `text`/`source_url` for the given `source_type`, `source_type` other than `"text"`/`"article"`, or mixing fields across the two shapes), `401` (missing/invalid/unauthorized credentials — see Authentication, above), `500` (`{ "error": { "code": "DB_ERROR", "message": "Failed to create item." } }` — DB error, logged server-side, not exposed to the client).
**Status Codes:** `201` created, `400` invalid body, `401` unauthenticated, `500` DB failure.

## `POST /items/pdf` — Implemented (PDF upload, Part 1)

Submit an authenticated `multipart/form-data` request with a single part named `file`. The file must be at most 6 MiB and have a `.pdf` extension, `application/pdf` media type, and a PDF header. The API starts with a reserved row and publishes its private Storage key only after upload succeeds.

A `201` body is the item with `source_type: "pdf"`, its original filename as `title`, `file_size_bytes`, and the private `raw_file_ref`. `X-Processing-Queue: unconfirmed` indicates that enqueueing could not be confirmed. `ready` means capture processing is complete. The worker extracts embedded PDF text and can run [local OCR on textless pages](../docs/pdf-ocr.md) before marking new items `ready`. For older Part 1 items and extraction failures, see [PDF text extraction](../docs/pdf-text-extraction.md). `GET /items` excludes in-progress file reservations until the upload is confirmed or marked failed.

Errors include `400` (invalid multipart), `401` (authentication), `413` (size), `415` (media or PDF header), `429` (upload capacity), and `503` (capture not confirmed, with an `item_id` for checking). See [setup and recovery](../docs/pdf-upload.md).

## `POST /items/image` — Implemented

Send one authenticated multipart `file` containing a PNG or JPEG, up to 6 MiB and 20 megapixels. The response uses the item view with `source_type: "image"`. The existing queue header reports unconfirmed job submission. The worker saves local English OCR output in `extracted_text`, which may be an empty string for an image without recognized text. See [image upload and OCR](../docs/image-upload-ocr.md) for the full limits, Storage setup, and recovery command.

## `GET /items` — Implemented (Phase 0 — July 20, 2026; auth added August 6, 2026)
**Purpose:** List all items belonging to the authenticated user, newest first.
**Request:** No query params yet — filtering by `tag`/`project_id`/`source_type` is deferred, not built this step (kept out to keep this step small; see `TASK_CONTEXT.md` → Scope Boundaries).
**Response (200):** array of full `Item` rows where `user_id` matches the authenticated caller, ordered by `created_at` descending. Items inserted before authentication existed (`user_id = null`) will not appear — see `AI_MEMORY/DATABASE_SCHEMA.md` → Known Limitations for the one-time backfill needed to bring old test rows back into view, if wanted.
**Auth:** Required — see Authentication, above.
**Possible Errors:** `401` (see Authentication, above), `500` (same `DB_ERROR` shape as above).
**Status Codes:** `200` success, `401` unauthenticated, `500` DB failure.

## `GET /items/:id` — Draft
**Purpose:** Fetch full item detail including extracted text and summary.

## `PATCH /items/:id` — Draft
**Purpose:** Edit AI-assigned tags, summary, or project association (user override, per FR-13).

## `DELETE /items/:id` — Draft
**Purpose:** Delete item + its embedding + its raw file (per FR-24).

## `POST /chat/sessions` — Draft
**Purpose:** Create a chat session scoped to all items, a tag, a project, or a manual item selection.

## `POST /chat/sessions/:id/messages` — Draft
**Purpose:** Send a message, stream back a grounded (RAG) answer with source citations.

## `GET /projects` / `POST /projects` — Draft
**Purpose:** List/create projects (V2 feature — stub only for now).

## `GET /search` — Draft
**Purpose:** Semantic search across items, optionally filtered by tag.
**Request:** Query params: `q`, `tag`

---

**Note:** None of these are finalized. Fill in real request/response shapes, status codes, and examples as each endpoint is actually built in Phase 1 — don't let this file get ahead of the real implementation.

## Frontend Part 5 · Active chat contracts

All routes below authenticate the current owner. The UI uses server actions, with the bearer token read on the server.

| Route | Contract |
| --- | --- |
| GET /search?q=... | Up to 300 characters, default 10 results |
| POST /chat/sessions | Create a conversation and return its ID |
| GET /chat/sessions?offset=0 | Up to 50 sessions, newest first |
| POST /chat/sessions/:id/messages | Submit question up to 1000 characters, save and return status, answer and citations |
| GET /chat/sessions/:id/messages?offset=0 | Up to 50 turns, oldest first |

POST /chat is the separate single-turn route. See [UI guide](../docs/frontend-chat.md).

## Part 6 · Conversation navigation

All history operations use the authenticated owner. GET /chat/sessions now returns newest activity first with first_question, last_activity and custom_title. POST /chat/sessions/search takes query (1–120 characters) and offset. PATCH /chat/sessions/:id takes title (1–80 characters, null resets). GET messages adds custom_title. Search requests use a body so queries stay out of the URL. The frontend projects only title, ID and activity date for history rows.

## Citation map

GET /chat/sessions/graph?offset=0 requires a bearer token. The server supplies the owner. Offset is a nonnegative integer up to 2147483597. Returns a graph array of up to 50 recent sessions with id, custom_title, first_question and links. Each link has item_id and turns (distinct answered turns citing that item). Responses are private and use no-store. Invalid query returns 400, missing authentication 401 and storage failure 503 GRAPH_UNAVAILABLE.

## Parts 7.2–7.3

The web client sequences at most five ordinary chat turns. The messages endpoint still receives one question per request. Each response is saved individually.

PATCH /items/:id/title accepts a bearer token and JSON with only title, a single-line string of 1–120 characters or null to reset. The owner comes from authentication. Success returns the trimmed title or null. Missing and foreign items both yield 404. Invalid requests yield 400, authentication failures 401 and storage failure 503. GET /items exposes the nullable custom_title on migrated databases.

## Part 8

Existing chat endpoints and response formats are unchanged. Proposed model answers and fallback spans receive a local evidence review. Insufficient support returns insufficient_context with no citations. A reviewer transport failure uses the existing unavailable response. No additional client request or API key is required.

## Part 11 · GET /chat/sessions/graph/related

Authenticated, no query parameters, no-store. The verified user ID is the sole owner input. Returns {indexed, limited, links} with up to 200 indexed sources and 400 undirected links. Each link contains ordered UUIDs a and b, numeric cosine score and boolean same for exact extracted text equality. No vectors or source bodies. Disabled semantic search or failed lookup returns 503. The existing graph route remains independent.

## Part 12

GET /search and chat retain their wire formats. A match can now point into the middle of a source. Search previews are shortened to 280 UTF-16 units. A scoped short follow-up uses the still-current cited item without exposing a synthetic similarity score.

## Part 12.1A

Opt-in authenticated GET /account/profile returns {profile} or {profile:null}. POST accepts first_name, nullable last_name and username. Fastify fixes the owner from the verified session. Creation returns 201, invalid fields 400, uniqueness conflicts 409, unavailable storage 503. POST /internal/account is a loopback-only Next server lookup protected by the account secret. Never proxy this endpoint to browsers. See [setup](../docs/accounts.md).

## 12.1A · Login checks

POST /internal/check handles server-only challenge creation, attempts and consumption. Protected Fastify requests in account mode require a web_login record for the verified session. See [Mac checks](../docs/account-checks.md).

The internal password operation approves only a confirmed Supabase owner with a password authentication claim. The remaining code purposes are signup and reset. Old login-code URLs redirect to login.

## 12.1B · Google

POST /internal/google is a loopback-only account bridge with the existing shared secret. Start returns a raw nonce for the Next server. Finish consumes that nonce and exchanges a Google credential for a checked Supabase session. Never log either body. See [setup and verification](../docs/google-signin.md).

## 12.1C.1 · GitHub

POST /internal/github accepts start with a return path or finish with an opaque flow and code. Only the loopback account bridge can call it. The browser returns to /auth/github. Never log codes or credentials. [Guide](../docs/github-signin.md)

## 12.1C.2 · Microsoft

POST /internal/microsoft starts and completes a Microsoft attempt behind the loopback guard. The browser returns to /auth/microsoft. The server accepts only an approved Supabase session. [Guide](../docs/microsoft-signin.md)

## Part 13.2 · Video uploads

POST /items/video accepts a multipart file up to 16 MiB. GET /items/video/:id streams a ready owner video with single byte ranges. Next proxies /media/:id.

## Part 13.2A · Library deletion and scrolling

Owner-scoped DELETE /items/:id, confirmation in both readers and independent Explorer panes. See [checks and recovery](../docs/part13-2a.md).

## Part 13.2B · Saved chats

Apply 0018 for persistent pins and owner-scoped chat deletion. PATCH /chat/sessions/:id/pin and DELETE /chat/sessions/:id use the verified account. See [release checks](../docs/part13-2b.md).

## Part 13.2D · Mobile startup and workspace actions

Authenticated GET /items/catalog returns metadata, short previews and tags. POST /items/matches accepts a literal query up to 1,000 characters and returns matching IDs. GET /items/:id/content reads one owned source, including cues and summary. The web POST /content route requires the current workspace scope and forwards no client-selected owner. GET /items remains compatible. GET /chat/sessions/:id/messages includes pinned for the active header. [Installation and acceptance](../docs/part13-2d.md)
