-- Apply after 0006. This read-only RPC uses the existing ranking in one snapshot.
begin;
set local search_path = pg_catalog, public, extensions;

create function public.find_chat_sources(p_user_id uuid, p_embedding vector)
returns table (id uuid, title text, source_type text, passage text, similarity double precision)
language sql stable
set search_path = pg_catalog, public, extensions
as $$
  select ranked.id, left(ranked.title, 160), ranked.source_type,
         left(ltrim(i.extracted_text), 1200), ranked.similarity
  from public.find_items_by_embedding(p_user_id, p_embedding, 5) as ranked
  join public.item as i on i.id = ranked.id
  where i.user_id = p_user_id and i.status = 'ready'
  order by ranked.similarity desc, ranked.id;
$$;

revoke all on function public.find_chat_sources(uuid, vector) from public, anon, authenticated;
grant execute on function public.find_chat_sources(uuid, vector) to service_role;
commit;
