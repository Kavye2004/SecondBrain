-- Part 13.2D. Read-only projections. Only the authenticated API supplies p_owner.
begin;
create or replace function public.library_catalog_v1(p_owner uuid)
returns table(id uuid, source_type text, status text, custom_title text, title text,
  source_url text, extracted_text text, summary text, tags text[], created_at timestamptz)
language sql stable security invoker set search_path = pg_catalog, public as $$
  select i.id, i.source_type, i.status, i.custom_title, left(i.title, 512),
         i.source_url, left(i.extracted_text, 240), left(i.summary, 480), i.tags, i.created_at
  from public.item i
  where i.user_id = p_owner and
    (i.file_size_bytes is null or i.raw_file_ref is not null or i.status <> 'processing')
  order by i.created_at desc, i.id desc
$$;

create or replace function public.library_matches_v1(p_owner uuid, p_query text)
returns table(id uuid)
language sql stable security invoker set search_path = pg_catalog, public as $$
  select i.id from public.item i
  where i.user_id = p_owner and
    (i.file_size_bytes is null or i.raw_file_ref is not null or i.status <> 'processing')
    and length(p_query) between 1 and 1000 and
    (strpos(lower(i.extracted_text), lower(p_query)) > 0
     or strpos(lower(i.summary), lower(p_query)) > 0
     or (i.custom_title is null and strpos(lower(i.title), lower(p_query)) > 0))
  order by i.created_at desc, i.id desc
$$;
revoke all on function public.library_catalog_v1(uuid), public.library_matches_v1(uuid,text) from public, anon, authenticated;
grant execute on function public.library_catalog_v1(uuid), public.library_matches_v1(uuid,text) to service_role;
commit;
