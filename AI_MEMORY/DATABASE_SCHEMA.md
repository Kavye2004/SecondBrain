## Part 18.2 · Editable flashcards

0030 adds flashcard_deck keyed by owner and source, a server-only flashcards_v1 RPC and cleanup triggers on item and library_trash. Active, ready sources gate access. A card survives a Trash move and restore. Permanent deletion removes the deck. No backfill. Workspace export v1 does not include decks. [Guide](../docs/part18-2.md)

## Part 18.1 · Source-linked quizzes

No schema change after 0029. Quiz scores, answers and generated options are transient. No cloud history, new tables, policies, buckets or background jobs. [Guide](../docs/part18-1.md)

## Part 17.3 · Mobile controls and large libraries

No migration after 0029. No extra text index, library snapshot or share queue. Paging is local to the interface. [Guide](../docs/part17-3.md)

## Part 17.2 · Mobile sharing

Keep migration 0029. No migration, bucket, device token or dedicated share table. Captures use existing article, text, image, PDF, audio and video records. [Guide](../docs/part17-2.md)

## Part 17.1 · Browser Clipper

No migration after 0029. Links are articles, passages are text with a source URL line, and screenshots are regular JPEG images with optional titles. No new table, upload bucket or persistent browser queue. [Guide](../docs/part17-1.md)

## Part 16.2 · Answer modes and recall practice

No migration in 16.2. Migration 0029 remains current. The mode selector and answer visibility are transient. Typed slash commands are part of the original saved question. [Guide](../docs/part16-2.md)

## Part 16.1 · Behaviour Engine · Reply style

Migration 0029 adds public.reply_style with a per-user revision. The service calls reply_style_v1(uuid,jsonb) with the authenticated owner. Row-level security and restricted grants block direct client access. Empty preferences clear both settings. [Guide](../docs/part16-1.md)

## Part 15.11 · Data export and portability

Migration 0028 adds the stable, service-only workspace_export_v1(uuid,jsonb) RPC. No tables or existing rows change. Vectors are numeric arrays. Trash payloads omit internal receipts and private object references from the exported records. [Guide](../docs/part15-11.md)

## Part 15.10 · Duplicate review

Migration 0027 adds duplicate_keep with RLS, the service-only duplicate_review_v1(uuid,jsonb) RPC and a cleanup trigger on item deletion. It stores per-owner IDs and content digests. Trash moves use 0026 within the same transaction. [Guide](../docs/part15-10.md)

## Part 15.9 · Library Trash

0026 adds public.library_trash with RLS, a per-owner time index and service-only library_trash_v1(uuid,jsonb). The archive holds the item snapshot, vector, passages, memberships and one move ticket. [Guide](../docs/part15-9.md)

## Part 15.8.1 · Drop a chat into a message

0025 replaces the service-only function from 0024. prepare_once and finish_once validate temporary IDs together with persistent links, then retain only the persistent prefix. Prior rows and link arrays are preserved. [Guide](../docs/part15-8-1.md)

## Part 15.8 · Combine chats

0024 adds chat_session.context_ids, a GIN index, deletion cleanup and service-only chat_context_v1. Existing sessions start with no links. Linked replies store the title and turn references used at send time. Detaching a source changes future replies only. [Guide](../docs/part15-8.md)

## Part 15.7 · Drag into Collections

0023 adds nullable drop_receipt UUIDs to collection_file and collection_chat. The service-role collection_drop_v1 RPC takes the same per-owner advisory lock as 0021 and delegates membership changes to collection_board_v1. A fresh link gets a random receipt, while a duplicate never gets a receipt. Undo checks owner, collection, entry, kind and current receipt. Ordinary additions leave it null. The interface times out after 12 seconds. Database validity ends when the link disappears. [Guide](../docs/part15-7.md)

## Part 15.6 · Manual summaries and tags

0022 adds item.summary_manual, tags_manual, suggested_summary, suggested_tags and metadata_version. The owner-scoped item_metadata_v1 RPC is granted to service_role only. It checks the row and version under a lock. Per-field before-update triggers intercept direct AI writes. The version trigger runs last. Keep the trigger order and do not let worker updates set metadata_version or the protection flags. [Guide](../docs/part15-6.md)

## Part 15.5 · Collections

0021 adds library_collection, collection_file and collection_chat. Composite owner keys enforce isolation. Links follow permanent item and chat deletion. Archiving changes a flag and preserves memberships. Names are unique per owner including archived names. Table access is revoked and RLS enabled. Only the service role can invoke the new collection_board_v1 RPC through the backend, apart from privileged database administrators. [Guide](../docs/part15-5.md)

## Part 15 · Projects and subprojects

0020_projects.sql adds public.project with parent hierarchy, owner and trash flag. Composite keys enforce same-owner parents and file/chat assignments. Existing item.project_id is validated. chat_session.project_id is nullable. project_board_v1 handles editing, project_active_v1 and project_files_v1 define scope, project_rank_v1 ranks and project_finish_v1 persists a validated turn. Access is via server roles only. Data stays intact on code rollback. [Guide](../docs/part15.md)

## Part 14.2 · Selected-source chat

No change after 0019. Existing chat_turn.result JSONB stores the source selection for each scoped answer. chat_session.scope remains unchanged. The project-tree prototype has no database writes. The planned project and parent links require a separate reviewed migration. [Mac guide](../docs/part14-2.md) · [Part 15 hierarchy](../docs/part15-projects.md)

## Part 14.1 · Study one saved source

No schema change after 0019. Study reads source_type, status, extracted_text and video_cues on a single item selected by verified owner and ID. Revisions are computed in memory. No guide or model output is written to Supabase. [Guide](../docs/part14-1.md)

## Part 12.1D · Profile editing

0016 grants service_role column updates on first_name, last_name and username. The existing lowercase reservation index enforces uniqueness. Browser permissions are unchanged.

# DATABASE_SCHEMA.md — Second Brain

> Maintain ER diagrams, relationships, indexes, constraints, migration history, and optimization notes here. Draft pulled from PRD Section 11 — expand as real migrations are written.

---

## Entities (draft)

**Item**
`id, user_id, source_type (article|pdf|video|audio|image|text), source_url (nullable), raw_file_ref, title, extracted_text, summary, tags[], project_id (nullable), created_at, status (processing|ready|failed)`

**Embedding**
`id, item_id (FK → Item), vector, chunk_index, chunk_text`
- One item can have multiple embedding rows (chunked for long content).

**Project**
`id, user_id, name, description, created_at`

**Tag**
- MVP: simple string array on `Item`. Normalize into its own table later only if tag-level features (rename, merge, analytics) require it — don't over-engineer this early.

**ChatSession**
`id, user_id, scope (all|tag|project|item_ids[]), created_at`

**ChatMessage**
`id, session_id (FK → ChatSession), role (user|assistant), content, cited_item_ids[], created_at`

## Relationships (draft)
- `Item` 1—N `Embedding` (one item, multiple chunks)
- `Project` 1—N `Item` (nullable FK — an item may not belong to a project)
- `ChatSession` 1—N `ChatMessage`

## Indexes (to add during implementation)
- `Item.user_id` — every query is scoped to a user — **added in `0001_create_item_table.sql`** (`item_user_id_idx`)
- `Item.status` — **added in `0001_create_item_table.sql`** (`item_status_idx`). Originally written expecting workers to *poll* this column for `processing` items; as of Decision #13, dispatch is push-based (BullMQ), not poll-based — this index's actual current use is smaller (admin/debug queries like "show me everything stuck processing"), with its originally-intended use (a periodic sweep for items whose job was lost entirely) planned but not yet built — see Known Limitations, below.
- `Embedding.item_id`
- Vector index on `Embedding.vector` (pgvector: `ivfflat` or `hnsw`, choose based on read-vs-write pattern once real data volume is known)

## Constraints
- `Embedding.item_id` → `ON DELETE CASCADE` (deleting an item must delete its embeddings — required by FR-24)
- `Project.id` on `Item.project_id` → `ON DELETE SET NULL` (deleting a project shouldn't delete its items)

## Migration History
- `0001_create_item_table.sql` (written July 19, 2026, **confirmed applied** — per developer status ahead of the authentication step: `POST`/`GET /items` validated end-to-end against Supabase) — enables `pgcrypto` + `vector` extensions, creates `item` with the columns/indexes below. `project_id` has no FK constraint yet (no `project` table exists — Phase 2 per PRD Section 16). **No migration was needed for article (URL) capture** (August 15, 2026 — `adr/0011-readability-extraction-for-article-capture.md`): `source_type: 'article'` and `source_url` were both already valid per this migration's own check constraint and column definitions, from the very first migration — this step is the first to actually write and read them, not the first to make them possible.
- **Planned, not yet written:** a follow-up migration to tighten `item.user_id` from nullable to `not null references auth.users(id)`, now that authentication exists (Decision #12; `adr/0008-single-user-authentication.md`). Deliberately deferred rather than done as part of the auth step itself — it needs an actual `auth.users` row to reference (the developer's own account, created as part of this step's Manual Tests) and a decision on what to do with any pre-auth rows that currently have `user_id = null`. Tracked in `AI_MEMORY/TASK_CONTEXT.md`.

- Migration `0002_pdf_upload.sql` adds nullable `item.file_size_bytes` and enforces the owner-scoped object path on new PDF captures. It enables RLS and revokes direct client-role access to the item table. Hosted deployment remains to be verified.

## Known Limitations
- **`item.summary` and `item.tags` are now written by the worker, not just `item.status`** (August 12, 2026 — `adr/0010-llm-provider-for-tagging-and-summarization.md`) — **but only when `LLM_API_KEY` is configured (August 17, 2026 — Decision #16: LLM enrichment is optional, not required).** `worker/src/db/items.ts`'s `updateItemContent` writes both columns together once the `generateSummaryAndTags` pipeline stage produces them. If `LLM_API_KEY` is unset, this stage no-ops entirely — the item still reaches `status: "ready"`, but `summary`/`tags` are never written and stay `null`/`[]`. **This means an item's `summary`/`tags` being empty, once `status` is `"ready"`, is currently ambiguous between "LLM was never configured" and "LLM was configured but the call somehow produced nothing"** — both look identical in the row itself; only server logs (or checking whether `LLM_API_KEY` is set at all) currently distinguish them. Not fixed with a new column — not warranted for a single boolean condition; see Decision #16's Tradeoffs. `item.project_id` is **not** written by this stage and remains `null` for every item — no category-suggestion logic exists yet (FR-11(c) is explicitly deferred; see the ADR). `item.title` is written for `article`-type items (see the next entry) but not for `text`-type items — FR-11 doesn't ask for text-item title generation.
- **`item.title` and `item.extracted_text` are now written by the worker for `article`-type items** (August 15, 2026 — `adr/0011-readability-extraction-for-article-capture.md`). `worker/src/db/items.ts`'s `updateItemExtraction` writes both columns together once the `extractArticleText` pipeline stage successfully fetches and parses the item's `source_url`. Two related gaps, both real and currently open, not silently accepted as fine: (1) **no JavaScript rendering** — a plain `fetch` only sees a page's initial HTML response, so pages whose readable content is built client-side won't extract well or at all; (2) **no author/publish-date/hero-image capture** — FR-1 mentions extracting these, but the `item` table has no columns for them (only `title`), a gap that predates this step and isn't fixed by it. See the ADR's Tradeoffs for both, plus a minimal-SSRF-posture note (protocol allowlist only, no private/loopback IP-range defense).
- **No chunking for long `extracted_text`.** The summary/tagging stage truncates input to 12,000 characters before sending it to the LLM (`worker/src/llm/client.ts`'s `MAX_INPUT_CHARS`) — a genuinely long captured text (pasted, or now extracted from a long article) gets a summary based only on its first ~12,000 characters, not proper handling of the full content. A real fix (map-reduce summarization, or chunking ahead of the embedding stage once that exists) is not built yet.
- `item.user_id` is application-enforced but not yet database-enforced: every row inserted through `POST /items` since Decision #12 has a real `user_id` (taken from the verified auth token), and `GET /items` filters on it, but the column itself is still nullable at the database level — see the planned migration above. Any item rows inserted before authentication existed have `user_id = null` and will no longer appear in `GET /items` (which now filters by the caller's id); if you want that old test data to show up again, backfill it manually in the Supabase SQL editor: `update item set user_id = '<your-auth-user-id>' where user_id is null;`, using the id shown for your account under Authentication → Users in the Supabase dashboard.
- **No reconciliation sweep for stuck items** (Decision #13; `adr/0009-capture-pipeline-job-architecture.md`): if a `process-item` job is lost entirely — a Redis restart without persistence, a worker crash between picking up a job and BullMQ's own stalled-job detection kicking in — the corresponding item is left at `status: "processing"` forever, with nothing currently checking for that. `item_status_idx` already exists and is the natural index for a future periodic sweep (`select id from item where status = 'processing' and created_at < now() - interval 'N minutes'`), but no such sweep is built yet. A real, currently-open gap, not a hidden one.

## Normalization / Optimization Notes
None yet — revisit once real query patterns exist (premature indexing/normalization before there's real usage data is wasted effort).

## Migration 0009 · Chat history

chat_session.custom_title is nullable. search_chat_sessions(uuid,text,integer) filters on the owner, derives first question and last activity and paginates 50 at a time. Only service_role receives execute access and column-specific UPDATE. RLS and the compound owner/session foreign key from 0008 remain in place.

## 0010 citation graph

public.citation_graph(uuid, integer) runs with invoker rights for service_role only. It pages through the 0009 history function, checks both turn owner and ready item owner, and counts each answer once per item. No stored edges, reindexing or backfill. See [development checks](../docs/knowledge-graph.md).

## 0011 item titles

public.item.custom_title is an optional display override. The worker continues to write title. The service role can update custom_title through the owner-filtered API. No backfill is required. Source rollback can leave the column intact.

## 0012 · source_relationships(uuid)

Read-only stable SQL function, invoker privileges, execute granted to service_role and revoked from public, anon and authenticated. Joins ready owner items to fresh item_search_embedding rows. See [limits and rollback](../docs/part11.md). No new tables or background jobs.

## 0013 · Private passage index

item_passage stores source ID, content hash, code point position and size, and a 768-dimensional embedding. RLS is enabled. The backend uses rank_passages and the worker uses replace_passages with a locked ownership and freshness check. Keep the original item index. See [audit and backfill](../docs/part12.md).

## 0014 · Account profiles

account_profile.user_id references auth.users.id with cascading deletion. An originally lowercase handle, names and creation time belong to one owner. RLS permits authenticated self-read. Fastify performs insert-only claims with the backend role. No email copy, credentials, identity rewrite or backfill.

## 12.1A · Login checks

Migration 0015 preserves username case, reserves lower(username) uniquely, adds a private web_login table and restricts the recovery eligibility function to service_role. See [Mac checks](../docs/account-checks.md).

## Part 13.2 · Video uploads

0017 extends item_file_upload_metadata_check for mp4/mov. video_cues holds ordered JSON objects with start and end in seconds and text. Use the private secondbrain-videos bucket.

## Part 13.2B · Saved chats

Apply 0018 for persistent pins and owner-scoped chat deletion. PATCH /chat/sessions/:id/pin and DELETE /chat/sessions/:id use the verified account. See [release checks](../docs/part13-2b.md).

## Part 13.2D · Mobile startup and workspace actions

Migration 0019 adds service-only, security-invoker library_catalog_v1(uuid) and library_matches_v1(uuid,text). Both require the authenticated owner and exclude pending file reservations. No changes to existing records, index vectors or models. Check prerequisites and grants using docs/13.2d-preflight.sql. [Installation and acceptance](../docs/part13-2d.md)
