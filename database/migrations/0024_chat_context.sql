-- Part 15.8. Apply once when the preflight reports 0024.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public;
do $$begin
 if to_regprocedure('public.collection_drop_v1(uuid,jsonb)') is null then raise exception 'Check 0023 first'; end if;
end$$;
alter table public.chat_session add column context_ids uuid[] not null default '{}'
 check(cardinality(context_ids)<=3 and not (id=any(context_ids)));
create index session_context_sources on public.chat_session using gin(context_ids);

create function public.detach_chat_v1() returns trigger language plpgsql security definer
 set search_path=pg_catalog,public as $$
begin
 update public.chat_session set context_ids=array_remove(context_ids,old.id)
 where user_id=old.user_id and context_ids @> array[old.id];
 return old;
end$$;
revoke all on function public.detach_chat_v1() from public,anon,authenticated;
create trigger chat_context_cleanup after delete on public.chat_session
 for each row execute function public.detach_chat_v1();

-- Only the backend may pass a completed model answer. No locks span inference.
create function public.chat_context_v1(p_owner uuid,p_cmd jsonb)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 op text:=p_cmd->>'op'; dest uuid:=(p_cmd->>'target')::uuid; k uuid;
 ids uuid[]:='{}'; prior uuid[]:='{}'; scope_id uuid; pname text;
 rowdata record; samples jsonb; total int; node jsonb;
 linked jsonb:='[]'; target jsonb; stamp text;
 title text:=btrim(p_cmd->>'title'); answer jsonb:=p_cmd->'result';
begin
 if p_owner is null or op is null or op not in ('preview','apply','prepare','finish') then raise exception 'Invalid command';end if;
 if op in ('apply','finish') then
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,15));
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,158));
 end if;
 if dest is not null then
   select context_ids,project_id into prior,scope_id from public.chat_session
    where id=dest and user_id=p_owner for update;
   if not found then raise exception 'Unavailable destination'; end if;
 elsif op='apply' then raise exception 'Draft only';end if;
 ids:=prior;
 if p_cmd ? 'sources' then ids:=array(select jsonb_array_elements_text(p_cmd->'sources')::uuid); end if;
 if p_cmd ? 'add' then ids:=array_append(ids,(p_cmd->>'add')::uuid);end if;
 if cardinality(ids)>3 or (select count(distinct x) from unnest(ids) x)<>cardinality(ids)
   or dest=any(ids) then raise exception 'Duplicate or self' using errcode='SB401';end if;
 if op in ('prepare','finish') and (cardinality(ids)=0 or (dest is not null and ids<>prior)) then
   raise exception 'Links changed' using errcode='SB409';end if;
 if dest is null and cardinality(ids)>0 then
   select project_id into scope_id from public.chat_session where id=ids[1] and user_id=p_owner;
 end if;
 if scope_id is not null and cardinality(ids)>0 then
   if not public.project_active_v1(p_owner,scope_id) then raise exception 'Project unavailable' using errcode='SB403';end if;
   select name into pname from public.project where id=scope_id and user_id=p_owner;
 end if;
 if dest is not null and cardinality(ids)>0 and exists(
  with recursive edges(id) as (select unnest(ids) union
   select unnest(s.context_ids) from edges e join public.chat_session s on s.id=e.id and s.user_id=p_owner)
  select 1 from edges where id=dest
 ) then raise exception 'Cycle' using errcode='SB401';end if;
 foreach k in array array_remove(array_prepend(dest,ids),null) loop
   select id,custom_title,project_id into rowdata from public.chat_session
     where id=k and user_id=p_owner for share;
   if not found then raise exception 'Unavailable chat';end if;
   if cardinality(ids)>0 and (rowdata.project_id is distinct from scope_id or exists(
      select 1 from public.chat_turn t where t.user_id=p_owner and t.session_id=k
      and t.result ? 'project' and (t.result#>>'{project,id}') is distinct from scope_id::text
   )) then raise exception 'Different projects' using errcode='SB403';end if;
   -- Sample across the whole timeline. Always include first and latest.
   with history as (
    select id,question,result,row_number() over(order by created_at,id) as n,count(*) over() as tally
     from public.chat_turn where user_id=p_owner and session_id=k
   ), chosen as (
    select * from history where tally<=36 or n=tally or n>tally-6 or (n-1)%ceil(tally/29.0)::int=0
   )
   select coalesce(max(tally),0),coalesce(jsonb_agg(jsonb_build_object('id',id,'n',n,
    'q',left(question,280),'a',case when result->>'status'='answered' then left(result->>'answer',280) else '' end)
    order by n),'[]'::jsonb) into total,samples from chosen;
   if total=0 and k is distinct from dest then raise exception 'Empty chat' using errcode='SB404'; end if;
   node:=jsonb_build_object('id',k,'custom',rowdata.custom_title,'title',
     coalesce(rowdata.custom_title,left(samples#>>'{0,q}',80),'New chat'),'count',total,'samples',samples);
   if k=dest then target:=node;else linked:=linked||jsonb_build_array(node);end if;
 end loop;
 -- Equality marker for optimistic concurrency, never an authorization token.
 stamp:=md5(jsonb_build_array(dest,prior,scope_id,target,linked)::text);
 if op in ('preview','prepare') then
   return jsonb_build_object('target',target,'sources',linked,'stamp',stamp,'project',scope_id,'projectName',pname);
 end if;
 if stamp is distinct from p_cmd->>'stamp' then raise exception 'Stale preview' using errcode='SB409';end if;
 if title is not null and (length(title) not between 1 and 80 or title ~ '[[:cntrl:]]') then raise exception 'Invalid title';end if;
 if op='finish' then
   if scope_id is not null then
     if (answer#>>'{project,id}') is distinct from scope_id::text then raise exception 'Wrong project';end if;
     dest:=public.project_finish_v1(p_owner,dest,scope_id,false,p_cmd->>'projectVersion',p_cmd->>'question',answer);
   else
     if dest is null then insert into public.chat_session(user_id)values(p_owner) returning id into dest;end if;
     insert into public.chat_turn(user_id,session_id,question,result)values(p_owner,dest,p_cmd->>'question',answer);
   end if;
 end if;
 update public.chat_session set context_ids=ids,custom_title=coalesce(title,custom_title)
  where id=dest and user_id=p_owner;
 return jsonb_build_object('id',dest);
end$$;
revoke all on function public.chat_context_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.chat_context_v1(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
