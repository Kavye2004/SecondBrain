-- 0001_create_item_table.sql
--
-- First migration for Second Brain. Creates the `item` table (the only
-- table this phase needs) and enables the two Postgres extensions the
-- schema depends on now or very soon:
--   - pgcrypto  → gen_random_uuid(), used for the primary key default
--   - vector    → pgvector (Decision #2). Nothing in this migration has a
--                 vector column yet (that's `embedding.vector`, added in a
--                 later migration once the `embedding` table exists), but
--                 enabling the extension is a one-line, idempotent,
--                 zero-risk operation — doing it now avoids a second
--                 "just enable an extension" migration later.
--
-- Schema source of truth: AI_MEMORY/DATABASE_SCHEMA.md ("Item" entity).
-- Convention: additive, forward-only (see database/README.md) — never edit
-- this file once it has been applied anywhere; write a new migration instead.

create extension if not exists pgcrypto;
create extension if not exists vector;

create table if not exists item (
  id uuid primary key default gen_random_uuid(),

  -- Single-user MVP (Decision #6) — no auth system wired up yet, so this
  -- stays nullable for now. Will be made `not null references auth.users(id)`
  -- once Supabase Auth is added (tracked in AI_MEMORY/HANDOVER.md).
  user_id uuid null,

  source_type text not null
    check (source_type in ('article', 'pdf', 'video', 'audio', 'image', 'text')),
  source_url text null,
  raw_file_ref text null,
  title text null,
  extracted_text text null,
  summary text null,
  tags text[] not null default '{}',

  -- No `project` table exists yet (Phase 2 per PRD Section 16), so this is
  -- a plain column with no foreign key constraint for now. DATABASE_SCHEMA.md
  -- specifies `ON DELETE SET NULL` once the FK is added.
  project_id uuid null,

  status text not null default 'processing'
    check (status in ('processing', 'ready', 'failed')),

  created_at timestamptz not null default now()
);

-- Per DATABASE_SCHEMA.md "Indexes": every query is scoped to a user, and
-- background workers will poll for `processing` items.
create index if not exists item_user_id_idx on item (user_id);
create index if not exists item_status_idx on item (status);
