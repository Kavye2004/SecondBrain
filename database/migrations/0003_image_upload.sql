-- Apply after 0002 and before enabling image uploads.
begin;
SET LOCAL lock_timeout = '5s';

-- 0002 created this unnamed check using PostgreSQL's "item_check" name.
-- Verify the expected PDF constraint exists before changing the table.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.item'::regclass
      and conname = 'item_check'
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%file_size_bytes%'
      and pg_get_constraintdef(oid) like '%raw_file_ref%'
      and pg_get_constraintdef(oid) like '%''.pdf''%'
  ) then
    raise exception 'Expected PDF file metadata constraint from migration 0002';
  end if;
end $$;

alter table public.item
  add constraint item_upload_metadata_check
  check (
    file_size_bytes is null or (
      file_size_bytes > 0 and user_id is not null
      and source_type in ('pdf', 'image')
      and (status <> 'ready' or raw_file_ref is not null)
      and (
        raw_file_ref is null
        or (source_type = 'pdf' and raw_file_ref = user_id::text || '/' || id::text || '.pdf')
        or (source_type = 'image' and file_size_bytes <= 6291456 and raw_file_ref in (
          user_id::text || '/' || id::text || '.png',
          user_id::text || '/' || id::text || '.jpg'
        ))
      )
    )
  ),
  add constraint item_image_size_check
  check (source_type <> 'image' or file_size_bytes between 1 and 6291456);

alter table public.item drop constraint item_check;

commit;
