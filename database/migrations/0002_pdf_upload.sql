-- Apply after 0001 and before enabling the PDF upload API.
begin;

alter table public.item
  add column if not exists file_size_bytes integer
  check (
    file_size_bytes is null or (
      file_size_bytes > 0
      and source_type = 'pdf'
      and user_id is not null
      and (status <> 'ready' or raw_file_ref is not null)
      and (raw_file_ref is null or raw_file_ref = user_id::text || '/' || id::text || '.pdf')
    )
  );

-- Item reads and writes go through the Fastify API and worker service role.
-- Block direct browser access to private metadata, including object paths.
alter table public.item enable row level security;
revoke all on table public.item from public, anon, authenticated;
grant select, insert, update, delete on table public.item to service_role;

commit;
