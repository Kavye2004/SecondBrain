-- Part 15.10. Run once after preflight returns 0027.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public,extensions;
do $$begin
 if to_regprocedure('public.library_trash_v1(uuid,jsonb)') is null or
    to_regprocedure('public.source_relationships(uuid)') is null then
   raise exception 'Check migrations 0012 and 0026 first';
 end if;
end$$;

-- Keep only direct, owner-specific decisions. No document bodies or vectors.
create table public.duplicate_keep (
 user_id uuid not null references auth.users(id) on delete cascade,
 a uuid not null,b uuid not null, ha text not null,hb text not null,
 primary key(user_id,a,b),check(a<b)
);
alter table public.duplicate_keep enable row level security;
revoke all on public.duplicate_keep from public,anon,authenticated,service_role;

-- Do not introduce a new cascading dependency on item. A restored item is reviewed fresh.
create function public.duplicate_cleanup_v1() returns trigger language plpgsql
security definer set search_path=pg_catalog,public as $$
begin
 delete from public.duplicate_keep where user_id=old.user_id and (a=old.id or b=old.id);
 return old;
end$$;
revoke all on function public.duplicate_cleanup_v1() from public,anon,authenticated,service_role;
create trigger duplicate_cleanup after delete on public.item
 for each row execute function public.duplicate_cleanup_v1();

create function public.duplicate_review_v1(p_owner uuid,p_cmd jsonb)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public,extensions as $$
declare
 action text:=p_cmd->>'op'; mode text:=p_cmd->>'filter';
 x uuid:=(p_cmd->>'a')::uuid; y uuid:=(p_cmd->>'b')::uuid; target uuid:=(p_cmd->>'id')::uuid;
 idx int:=coalesce((p_cmd->>'offset')::int,0);
 graph jsonb; picked record; cards jsonb; version text; stats jsonb;
begin
 if p_owner is null or action is null or action not in ('list','keep','reopen','move') then raise exception 'Invalid command';end if;
 if action='list' then
   if mode is null or mode not in ('all','exact','similar','kept') or idx<0 then raise exception 'Invalid view';end if;
 else
   if x is null or y is null or x>=y then raise exception 'Invalid pair';end if;
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,15));
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,155));
   perform id from public.item where user_id=p_owner and id in (x,y) order by id for update;
   idx:=0;
 end if;
 graph:=public.source_relationships(p_owner);
 -- Compare each exact copy against one stable original to avoid quadratic group sizes.
 -- The digest only narrows candidates. Verify the actual text before labelling a match.
 with active as materialized (
   select i.id,md5(i.extracted_text) h,i.created_at
   from public.item i where i.user_id=p_owner and i.status='ready'
   and i.extracted_text ~ '[^[:space:]]'
   and (i.project_id is null or public.project_active_v1(p_owner,i.project_id))
 ), anchors as (
   select id,first_value(id) over(partition by h order by created_at,id) base from active
 ), candidates as (
   select least(z.id,z.base) a,greatest(z.id,z.base) b,true same,1.0::float8 score
   from anchors z join public.item l on l.id=z.id join public.item r on r.id=z.base
   where z.id<>z.base and l.extracted_text collate "C"=r.extracted_text collate "C"
   union all
   select g.a,g.b,false,g.score from jsonb_to_recordset(graph->'links') as g(a uuid,b uuid,same boolean,score float8)
   where not g.same and g.score>=0.95
 ), pairs as materialized (
   select c.*,l.h ha,r.h hb,k.a is not null kept
   from candidates c join active l on l.id=c.a join active r on r.id=c.b
   left join public.duplicate_keep k on k.user_id=p_owner and k.a=c.a and k.b=c.b and k.ha=l.h and k.hb=r.h
 ), counts as (
   select count(*) filter(where not kept) pending,count(*) filter(where kept) kept,
     count(*) filter(where same and not kept) exact,count(*) filter(where not same and not kept) similar from pairs
 )
 select p.*,to_jsonb(t) counts into picked from counts t left join lateral (
   select * from pairs q where
    case when action<>'list' then q.a=x and q.b=y
     when mode='kept' then q.kept
     else not q.kept and (mode='all' or (mode='exact')=q.same) end
   order by q.same desc,q.score desc,q.a,q.b limit 1 offset idx
 ) p on true;
 stats:=picked.counts||jsonb_build_object('limited',graph->'limited','indexed',graph->'indexed');
 if picked.a is null then
   if action<>'list' then raise exception 'Selection changed' using errcode='SB410';end if;
   return jsonb_build_object('stats',stats,'pair',null);
 end if;
 select jsonb_agg(jsonb_build_object(
   'id',i.id,'title',left(coalesce(nullif(i.custom_title,''),nullif(i.title,''),nullif(left(i.extracted_text,85),''),'Untitled'),200),
   'type',i.source_type,'date',i.created_at,'project',p.name,'tags',i.tags[1:10],
   'size',i.file_size_bytes,'length',char_length(i.extracted_text),'excerpt',left(i.extracted_text,640),
   'summary',left(i.summary,280),'manual',i.summary_manual,
   'links',cardinality(c.ids)) order by i.id),
   md5(string_agg(md5(to_jsonb(i)::text)||coalesce(p.name,'')||c.ids::text,',' order by i.id)
      ||picked.kept::text||picked.same::text||picked.score::text)
 into cards,version from public.item i left join public.project p on p.id=i.project_id and p.user_id=p_owner
 cross join lateral (select array(select collection_id from public.collection_file where user_id=p_owner and item_id=i.id order by collection_id) ids) c
 where i.user_id=p_owner and i.id in (picked.a,picked.b);
 if jsonb_array_length(cards) is distinct from 2 then raise exception 'Unavailable' using errcode='SB410';end if;
 if action='list' then
   return jsonb_build_object('stats',stats,'pair',jsonb_build_object('cards',cards,'stamp',version,
     'score',picked.score,'same',picked.same,'kept',picked.kept));
 end if;
 if version is distinct from (p_cmd->>'stamp') or picked.kept<>(action='reopen') then
   raise exception 'Review changed' using errcode='SB410';
 end if;
 if action='keep' then
   insert into public.duplicate_keep values(p_owner,x,y,picked.ha,picked.hb)
    on conflict(user_id,a,b) do update set ha=excluded.ha,hb=excluded.hb;
 elsif action='reopen' then
   delete from public.duplicate_keep where user_id=p_owner and a=x and b=y;
 else
   if target is null or target not in (x,y) then raise exception 'Invalid selection' using errcode='SB410';end if;
   return public.library_trash_v1(p_owner,jsonb_build_object('op','move','id',target));
 end if;
 return jsonb_build_object('ok',true);
end$$;
revoke all on function public.duplicate_review_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.duplicate_review_v1(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
