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
- `Item.status` — background workers poll for `processing` items — **added in `0001_create_item_table.sql`** (`item_status_idx`)
- `Embedding.item_id`
- Vector index on `Embedding.vector` (pgvector: `ivfflat` or `hnsw`, choose based on read-vs-write pattern once real data volume is known)

## Constraints
- `Embedding.item_id` → `ON DELETE CASCADE` (deleting an item must delete its embeddings — required by FR-24)
- `Project.id` on `Item.project_id` → `ON DELETE SET NULL` (deleting a project shouldn't delete its items)

## Migration History
- `0001_create_item_table.sql` (written July 19, 2026, **not yet applied**) — enables `pgcrypto` + `vector` extensions, creates `item` with the columns/indexes below. `user_id` is nullable for now (no auth system yet — see Decision #6 and `HANDOVER.md`). `project_id` has no FK constraint yet (no `project` table exists — Phase 2 per PRD Section 16).

## Normalization / Optimization Notes
None yet — revisit once real query patterns exist (premature indexing/normalization before there's real usage data is wasted effort).
