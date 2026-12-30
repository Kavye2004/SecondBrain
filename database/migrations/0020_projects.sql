-- Apply once after docs/15-preflight.sql returns 0020. No content is deleted or relabelled.
begin;
set local search_path=pg_catalog,public,extensions;
set local lock_timeout='5s';
do $$ begin
  if exists(select 1 from public.item where project_id is not null) then
    raise exception 'Review legacy item.project_id values before applying 0020';
  end if;
  if to_regprocedure('public.library_catalog_v1(uuid)') is null then raise exception 'Apply 0019 first'; end if;
end $$;
create table public.project(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid,
  name text not null check(name=btrim(name) and length(name) between 1 and 90 and name !~ '[[:cntrl:]]'),
  trashed boolean not null default false,
  unique(user_id,id),
  check(parent_id is distinct from id),
  foreign key(user_id,parent_id) references public.project(user_id,id)
);
create unique index project_sibling_names on public.project(user_id,parent_id,lower(name)) nulls not distinct;
alter table public.project enable row level security;
revoke all on public.project from public,anon,authenticated,service_role;
grant select on public.project to service_role;
alter table public.item add constraint item_project_owner check(project_id is null or user_id is not null),
  add constraint item_project_fk foreign key(user_id,project_id) references public.project(user_id,id) on delete set null (project_id);
alter table public.chat_session add column project_id uuid,
  add constraint session_project_fk foreign key(user_id,project_id) references public.project(user_id,id) on delete set null (project_id);
create index item_project_owner_idx on public.item(user_id,project_id);
create index session_project_owner_idx on public.chat_session(user_id,project_id);

-- A trashed ancestor hides its full branch. A separately trashed child keeps its own flag.
create function public.project_active_v1(p_owner uuid,p_id uuid)
returns boolean language sql stable security invoker set search_path=pg_catalog,public as $$
 with recursive ancestors as (
   select id,parent_id,trashed from public.project where user_id=p_owner and id=p_id
   union
   select p.id,p.parent_id,p.trashed from public.project p join ancestors a on p.id=a.parent_id
     where p.user_id=p_owner
 ) select coalesce(bool_or(parent_id is null) and not bool_or(trashed),false) from ancestors
$$;

-- The authenticated backend supplies p_owner. This is the only project write interface.
create function public.project_board_v1(p_owner uuid,p_cmd jsonb)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 op text:=p_cmd->>'op'; target uuid:=(p_cmd->>'id')::uuid; dest uuid:=(p_cmd->>'parent')::uuid;
 label text:=btrim(p_cmd->>'name'); moved int; keys uuid[];
begin
 if p_owner is null or op is null then raise exception 'Invalid request'; end if;
 if op <> 'list' then
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,15));
   if dest is not null and not public.project_active_v1(p_owner,dest) then raise exception 'Unavailable parent'; end if;
   if op in ('move','rename','trash') and not public.project_active_v1(p_owner,target)
     then raise exception 'Unavailable project'; end if;
   if op in ('move','restore') and exists(
     with recursive ancestors as (
       select id,parent_id from public.project where user_id=p_owner and id=dest
       union select p.id,p.parent_id from public.project p join ancestors a on p.id=a.parent_id where p.user_id=p_owner
     ) select from ancestors where id=target
   ) then raise exception 'Cyclic move'; end if;
   case op
     when 'create' then
       insert into public.project(user_id,name,parent_id) values(p_owner,label,dest) returning id into target;
     when 'rename' then
       update public.project set name=label where user_id=p_owner and id=target;
     when 'move' then
       update public.project set parent_id=dest where user_id=p_owner and id=target;
     when 'trash' then
       update public.project set trashed=true where user_id=p_owner and id=target;
     when 'restore' then
       update public.project set trashed=false,parent_id=dest,name=coalesce(label,name)
         where user_id=p_owner and id=target and trashed;
       if not found then raise exception 'Unavailable project'; end if;
     when 'files','chats' then
       keys:=array(select jsonb_array_elements_text(p_cmd->'ids')::uuid);
       if cardinality(keys) not between 1 and 100 then raise exception 'Invalid count'; end if;
       if op='files' then
         update public.item set project_id=dest where user_id=p_owner and id=any(keys);
       else
         update public.chat_session set project_id=dest where user_id=p_owner and id=any(keys);
       end if;
       get diagnostics moved=row_count;
       if moved<>cardinality(keys) then raise exception 'Unavailable selection'; end if;
     else raise exception 'Unknown operation';
   end case;
 end if;
 return jsonb_build_object(
   'changed',target,
   'nodes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'parent',parent_id,'trashed',trashed)
     order by lower(name),id) from public.project where user_id=p_owner),'[]'::jsonb),
   'files',coalesce((select jsonb_object_agg(id,project_id) from public.item where user_id=p_owner and project_id is not null),'{}'::jsonb),
   'chats',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'parent',s.project_id,
     'title',coalesce(s.custom_title,left(f.question,90),'Untitled chat'),'date',s.created_at) order by s.created_at desc,s.id)
     from public.chat_session s left join lateral (
       select question from public.chat_turn where session_id=s.id and user_id=p_owner order by created_at,id limit 1
     ) f on true where s.user_id=p_owner),'[]'::jsonb)
 );
end $$;

create function public.project_files_v1(p_owner uuid,p_id uuid,p_nested boolean)
returns table(id uuid,stamp text) language sql stable security invoker set search_path=pg_catalog,public as $$
 with recursive branch as (
   select p_id as id where public.project_active_v1(p_owner,p_id)
   union select p.id from public.project p join branch b on b.id=p.parent_id
     where p_nested and p.user_id=p_owner and not p.trashed
 ) select i.id,md5(i.extracted_text) from public.item i join branch b on i.project_id=b.id
 where i.user_id=p_owner and i.status='ready'
$$;

-- Filter by authorized membership before vector ranking, even for large projects.
create function public.project_rank_v1(p_owner uuid,p_id uuid,p_nested boolean,p_query vector)
returns jsonb language sql stable security invoker set search_path=pg_catalog,public,extensions as $$
 with members as materialized (select * from public.project_files_v1(p_owner,p_id,p_nested))
 select jsonb_build_object('name',p.name,'count',(select count(*) from members),
   'version',(select md5(string_agg(id::text||coalesce(stamp,''),',' order by id)) from members),
   'hits',coalesce((select jsonb_agg(to_jsonb(r) order by r.similarity desc,r.id) from
     public.rank_passages(p_owner,p_query,5,array(select id from members)) r
     join members m on m.id=r.id),'[]'::jsonb))
 from public.project p where p.id=p_id and p.user_id=p_owner and public.project_active_v1(p_owner,p_id)
$$;

-- Never publish a stale answer after files or branches leave the selected scope.
create function public.project_finish_v1(p_owner uuid,p_session uuid,p_id uuid,p_nested boolean,
 p_version text,p_question text,p_result jsonb)
returns uuid language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare current_version text; sid uuid:=p_session;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,15));
 select md5(string_agg(id::text||coalesce(stamp,''),',' order by id)) into current_version
 from public.project_files_v1(p_owner,p_id,p_nested);
 if current_version is null or current_version is distinct from p_version or exists(
   select 1 from jsonb_array_elements(p_result->'citations') c where not exists(
     select 1 from public.project_files_v1(p_owner,p_id,p_nested) f where f.id=(c->>'item_id')::uuid)
 ) then raise exception 'Project changed'; end if;
 if sid is null then
   insert into public.chat_session(user_id,project_id) values(p_owner,p_id) returning id into sid;
 elsif not exists(select 1 from public.chat_session where user_id=p_owner and id=sid)
   then raise exception 'Unavailable chat'; end if;
 insert into public.chat_turn(user_id,session_id,question,result) values(p_owner,sid,p_question,p_result);
 return sid;
end $$;
revoke all on function public.project_active_v1(uuid,uuid),public.project_board_v1(uuid,jsonb),
 public.project_files_v1(uuid,uuid,boolean),public.project_rank_v1(uuid,uuid,boolean,vector),
 public.project_finish_v1(uuid,uuid,uuid,boolean,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.project_active_v1(uuid,uuid),public.project_board_v1(uuid,jsonb),
 public.project_files_v1(uuid,uuid,boolean),public.project_rank_v1(uuid,uuid,boolean,vector),
 public.project_finish_v1(uuid,uuid,uuid,boolean,text,text,jsonb) to service_role;
commit;
