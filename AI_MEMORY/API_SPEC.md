# API_SPEC.md — Second Brain

> Complete API documentation. Every endpoint needs: Purpose, Request, Response, Validation, Authentication, Possible Errors, Status Codes, Examples. Fill each section in as it's actually implemented — this is a draft skeleton pulled from PRD Section 13.

---

## `POST /items` — Implemented (Phase 0, text-only — July 20, 2026)
**Purpose:** Create a new item. Phase 0 scope: text captures only — URL/file capture is Phase 1.
**Request:** `application/json`
```json
{ "source_type": "text", "text": "the pasted text" }
```
`source_type` must be exactly `"text"`; `text` must be a non-empty string. `additionalProperties: false` — anything else in the body (including `source_url`) is rejected, not silently dropped.
**Response (201):** the full inserted `item` row (`Item` type from `shared/`), e.g.:
```json
{
  "id": "…", "user_id": null, "source_type": "text",
  "source_url": null, "raw_file_ref": null, "title": null,
  "extracted_text": "the pasted text", "summary": null, "tags": [],
  "project_id": null, "created_at": "2026-07-20T…", "status": "processing"
}
```
`status` is left at the migration's default (`"processing"`) — it won't move to `"ready"` until the Phase 1 tagging/summary/embedding pipeline exists; see `PROJECT_STATE.md` → Known Limitations.
**Validation:** Fastify JSON Schema on the route (`backend/src/routes/items.ts`) — no separate validation library. See Decision #11.
**Auth:** None yet — MVP is single-user, no auth system built (Decision #6). `user_id` is not set on insert.
**Possible Errors:** `400` (schema validation — missing `text`, `source_type` other than `"text"`, or an unexpected field), `500` (`{ "error": { "code": "DB_ERROR", "message": "Failed to create item." } }` — DB error, logged server-side, not exposed to the client).
**Status Codes:** `201` created, `400` invalid body, `500` DB failure.

## `GET /items` — Implemented (Phase 0 — July 20, 2026)
**Purpose:** List all items, newest first.
**Request:** No query params yet — filtering by `tag`/`project_id`/`source_type` is deferred, not built this step (kept out to keep this step small; see `TASK_CONTEXT.md` → Scope Boundaries).
**Response (200):** array of full `Item` rows, ordered by `created_at` descending.
**Auth:** None yet — same as `POST /items`; returns every row in the table regardless of `user_id`.
**Possible Errors:** `500` (same `DB_ERROR` shape as above).
**Status Codes:** `200` success, `500` DB failure.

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
