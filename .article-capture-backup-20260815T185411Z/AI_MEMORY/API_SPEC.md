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

**Single-user enforcement:** primarily, disable sign-ups on the Supabase project (dashboard setting, outside this repo). Optionally, set `AUTH_ALLOWED_EMAIL` in `.env` to also reject any *other* valid Supabase Auth account at the application level — see `.env.example`.

---

## `POST /items` — Implemented (Phase 0, text-only — July 20, 2026; auth added August 6, 2026; enqueues processing as of August 8, 2026)
**Purpose:** Create a new item. Phase 0 scope: text captures only — URL/file capture is Phase 1.
**Request:** `application/json`
```json
{ "source_type": "text", "text": "the pasted text" }
```
`source_type` must be exactly `"text"`; `text` must be a non-empty string. `additionalProperties: false` — anything else in the body (including `source_url`) is rejected, not silently dropped.
**Response (201):** the full inserted `item` row (`Item` type from `shared/`), reflecting its state *at creation* — before the worker has had a chance to run, e.g.:
```json
{
  "id": "…", "user_id": "…", "source_type": "text",
  "source_url": null, "raw_file_ref": null, "title": null,
  "extracted_text": "the pasted text", "summary": null, "tags": [],
  "project_id": null, "created_at": "2026-08-08T…", "status": "processing"
}
```
`user_id` is the authenticated caller's Supabase Auth id (see Authentication, above) — taken from the verified token, never from the request body. `status` starts at `"processing"` and, per Decision #13, immediately gets enqueued to `worker/` for processing. As of Decision #14 (August 12, 2026), the worker's pipeline now does real work before flipping `status` to `"ready"`: it calls an LLM to fill in `summary` and `tags` (see `adr/0010-llm-provider-for-tagging-and-summarization.md`) — so a `GET /items` call shortly after creation should show a non-null `summary` and a non-empty `tags` array once `status` is `"ready"`, not just an empty pipeline having run. `title` and `project_id` are **not** filled in by this stage and stay `null` — see that ADR for why (no title-generation or category-suggestion logic exists yet). Extraction, OCR, transcription, and embedding are still future Phase 1 steps.

**Enqueue failure never fails this request** (PRD Section 9 — never lose the raw captured item): if the processing job fails to enqueue, this still returns `201` with the item exactly as shown above; the failure is logged server-side only (`backend/src/routes/items.ts`), not surfaced in the response. There is currently no client-visible way to tell that this happened — the item is simply left at `status: "processing"` indefinitely (see `DATABASE_SCHEMA.md` → Known Limitations on the not-yet-built reconciliation sweep for exactly this case).
**Validation:** Fastify JSON Schema on the route (`backend/src/routes/items.ts`) — no separate validation library. See Decision #11. Auth runs as a `preHandler`, which Fastify executes *after* schema validation — so a request with both a missing/invalid body and no `Authorization` header gets `400`, not `401`. Accepted default for a single-developer local tool; see `adr/0008-single-user-authentication.md`.
**Auth:** Required — see Authentication, above.
**Possible Errors:** `400` (schema validation — missing `text`, `source_type` other than `"text"`, or an unexpected field), `401` (missing/invalid/unauthorized credentials — see Authentication, above), `500` (`{ "error": { "code": "DB_ERROR", "message": "Failed to create item." } }` — DB error, logged server-side, not exposed to the client).
**Status Codes:** `201` created, `400` invalid body, `401` unauthenticated, `500` DB failure.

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
