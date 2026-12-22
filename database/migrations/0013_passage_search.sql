-- Additive. Keep the item vector for the map and for documents awaiting backfill.
begin;
set local search_path = pg_catalog, public, extensions;
create table public.item_passage (
  item_id uuid references public.item(id) on delete cascade,
  content_hash text not null,
  pos integer check (pos >= 0),
  size integer not null check (size between 1 and 1200),
  embedding vector(768) not null,
  primary key (item_id, pos)
);
alter table public.item_passage enable row level security;
revoke all on public.item_passage from public, anon, authenticated;
grant select, insert, delete on public.item_passage to service_role;

create function public.replace_passages(p_owner uuid, p_item uuid, p_hash text, p_rows jsonb)
returns boolean language plpgsql security invoker
set search_path = pg_catalog, public, extensions as $$
declare n int;
begin
  select length(extracted_text) into n from public.item
  where id=p_item and user_id=p_owner and md5(extracted_text)=p_hash for update;
  if not found then return false; end if;
  if p_rows is null or jsonb_array_length(p_rows) not between 1 and 256 then
    raise exception 'Invalid passage count';
  end if;
  delete from public.item_passage where item_id=p_item;
  insert into public.item_passage(item_id,content_hash,pos,size,embedding)
  select p_item,p_hash,r.pos,r.size,r.embedding::vector
  from jsonb_to_recordset(p_rows) as r(pos int,size int,embedding text)
  where r.pos+r.size <= n;
  if (select count(*) from public.item_passage where item_id=p_item) <> jsonb_array_length(p_rows)
  then raise exception 'Invalid passage bounds'; end if;
  return true;
end;
$$;

-- A null query is only used to refresh a short, previously cited source.
create function public.rank_passages(p_owner uuid, p_query vector, p_limit int, p_ids uuid[])
returns table(id uuid,title text,source_type text,passage text,similarity double precision)
language sql stable security invoker set search_path = pg_catalog, public, extensions as $$
  with eligible as materialized (
    select i.id,i.title,i.source_type,i.extracted_text,e.content_hash,e.embedding
    from public.item i join public.item_search_embedding e on e.item_id=i.id
    where i.user_id=p_owner and i.status='ready' and e.content_hash=md5(i.extracted_text)
      and (p_ids is null or i.id=any(p_ids))
  ), ranked as (
    select i.id,i.title,i.source_type,
      case when best.pos is null then left(ltrim(i.extracted_text),1200)
           else substr(i.extracted_text,best.pos+1,best.size) end as passage,
      case when p_query is null then null::float8
           else 1-coalesce(best.distance,i.embedding <=> p_query) end as similarity
    from eligible i left join lateral (
      select p.pos,p.size,p.embedding <=> p_query as distance
      from public.item_passage p where p.item_id=i.id and p.content_hash=i.content_hash
        and p_query is not null
      order by distance,p.pos limit 1
    ) best on true
    where p_query is not null or (p_ids is not null and length(i.extracted_text)<=600)
  )
  select * from ranked order by similarity desc,id limit greatest(1,least(p_limit,20));
$$;
revoke all on function public.replace_passages(uuid,uuid,text,jsonb), public.rank_passages(uuid,vector,int,uuid[]) from public,anon,authenticated;
grant execute on function public.replace_passages(uuid,uuid,text,jsonb), public.rank_passages(uuid,vector,int,uuid[]) to service_role;
commit;
