# database/

SQL migrations for the Supabase-hosted Postgres database (Decision #4).

## Convention
- One file per migration: `migrations/NNNN_description.sql` (zero-padded, sequential).
- Migrations are additive and forward-only — never edit a migration that's already been applied anywhere; write a new one instead.
- Applied via the Supabase CLI (`supabase migration up`) or `psql "$DATABASE_URL" -f migrations/NNNN_description.sql` for local dev.

## Status
Empty — the first migration (`Item` table + `pgvector` extension) is the next task after this scaffolding step. See `AI_MEMORY/TASK_CONTEXT.md`.
