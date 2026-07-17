# API_SPEC.md — Second Brain

> Complete API documentation. Every endpoint needs: Purpose, Request, Response, Validation, Authentication, Possible Errors, Status Codes, Examples. Fill each section in as it's actually implemented — this is a draft skeleton pulled from PRD Section 13.

---

## `POST /items` — Draft
**Purpose:** Create a new item from a URL, uploaded file, or raw text.
**Request:** TBD (multipart for file upload vs. JSON for URL/text — decide during implementation)
**Response:** TBD — likely `{ id, status: "processing", created_at }`
**Validation:** TBD
**Auth:** Required (single-user session for MVP)
**Possible Errors:** TBD
**Status Codes:** TBD
**Examples:** TBD

## `GET /items` — Draft
**Purpose:** List items, filterable by tag/project/source_type.
**Request:** Query params: `tag`, `project_id`, `source_type`
**Response:** TBD — array of item summaries
**Auth:** Required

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
