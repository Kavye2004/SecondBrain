-- Apply after 0005. pgvector may live in public or extensions.
begin;
set local search_path = pg_catalog, public, extensions;

-- Supabase commonly installs the vector type and operators in extensions.
do $$
begin
  if exists (
    select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'vector' and n.nspname = 'extensions'
  ) then
    grant usage on schema extensions to service_role;
  end if;
end;
$$;

create table public.item_search_embedding (
  item_id uuid primary key references public.item(id) on delete cascade,
  content_hash text not null,
  embedding vector(768) not null
);

alter table public.item_search_embedding enable row level security;
revoke all on public.item_search_embedding from public, anon, authenticated;
grant select, insert, update on public.item_search_embedding to service_role;

create function public.store_item_search_embedding(
  p_user_id uuid, p_item_id uuid, p_content_hash text, p_embedding vector
)
returns boolean
language plpgsql
set search_path = pg_catalog, public, extensions
as $$
begin
  perform 1 from public.item as i
  where i.id = p_item_id and i.user_id = p_user_id
    and md5(i.extracted_text) = p_content_hash
  for update;

  if not found then return false; end if;
  insert into public.item_search_embedding (item_id, content_hash, embedding)
  values (p_item_id, p_content_hash, p_embedding)
  on conflict (item_id) do update
    set content_hash = excluded.content_hash, embedding = excluded.embedding;
  return true;
end;
$$;

create function public.find_items_by_embedding(
  p_user_id uuid, p_embedding vector, p_limit integer
)
returns table (id uuid, title text, source_type text, excerpt text, similarity double precision)
language sql stable
set search_path = pg_catalog, public, extensions
as $$
  select i.id, i.title, i.source_type, left(i.extracted_text, 280),
         1 - (e.embedding <=> p_embedding)
  from public.item as i
  join public.item_search_embedding as e on e.item_id = i.id
  where i.user_id = p_user_id and i.status = 'ready'
    and e.content_hash = md5(i.extracted_text)
  order by e.embedding <=> p_embedding, i.id
  limit greatest(1, least(coalesce(p_limit, 10), 20));
$$;

revoke all on function public.store_item_search_embedding(uuid, uuid, text, vector)
  from public, anon, authenticated;
revoke all on function public.find_items_by_embedding(uuid, vector, integer)
  from public, anon, authenticated;
grant execute on function public.store_item_search_embedding(uuid, uuid, text, vector)
  to service_role;
grant execute on function public.find_items_by_embedding(uuid, vector, integer)
  to service_role;
commit;
