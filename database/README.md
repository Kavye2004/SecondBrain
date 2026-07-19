# database/

SQL migrations for the Supabase-hosted Postgres database (Decision #4).

## Convention
- One file per migration: `migrations/NNNN_description.sql` (zero-padded, sequential).
- Migrations are additive and forward-only — never edit a migration that's already been applied anywhere; write a new one instead.
- Applied via the Supabase CLI (`supabase migration up`) or `psql "$DATABASE_URL" -f migrations/NNNN_description.sql` for local dev.

## Applying a migration
Two ways — pick whichever is easier locally, both do the same thing:

1. **Supabase SQL Editor (no CLI install needed):** open your project's dashboard → SQL Editor → paste the contents of the migration file → Run.
2. **psql:** `psql "$DATABASE_URL" -f database/migrations/0001_create_item_table.sql`
   (needs `DATABASE_URL` set — see `.env.example` — and `psql` installed locally).

After applying, verify it worked with `npm run verify:db --workspace=backend`.

## Status
- `0001_create_item_table.sql` — written, **not yet applied** anywhere. Enables `pgcrypto` + `vector` (pgvector) extensions and creates the `item` table. See `AI_MEMORY/DATABASE_SCHEMA.md`.
