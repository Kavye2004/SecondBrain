-- Part 15.5. Apply once after docs/15-5-preflight.sql reports 0021.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public;
do $$begin
 if to_regprocedure('public.project_board_v1(uuid,jsonb)') is null then raise exception 'Apply 0020 first'; end if;
end$$;

-- A composite key prevents a link to another owner's source, even outside the RPC.
create unique index collection_item_owner_key on public.item(user_id,id);
create table public.library_collection(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 80 and btrim(name)=name and name !~ '[[:cntrl:]]'),
 archived boolean not null default false,
 unique(user_id,id)
);
create unique index collection_name_per_owner on public.library_collection(user_id,lower(name));
create table public.collection_file(
 user_id uuid not null, collection_id uuid not null, item_id uuid not null,
 primary key(user_id,collection_id,item_id),
 foreign key(user_id,collection_id) references public.library_collection(user_id,id) on delete cascade,
 foreign key(user_id,item_id) references public.item(user_id,id) on delete cascade
);
create table public.collection_chat(
 user_id uuid not null, collection_id uuid not null, session_id uuid not null,
 primary key(user_id,collection_id,session_id),
 foreign key(user_id,collection_id) references public.library_collection(user_id,id) on delete cascade,
 foreign key(user_id,session_id) references public.chat_session(user_id,id) on delete cascade
);
create index collection_file_lookup on public.collection_file(user_id,item_id);
create index collection_chat_lookup on public.collection_chat(user_id,session_id);
alter table public.library_collection enable row level security;
alter table public.collection_file enable row level security;
alter table public.collection_chat enable row level security;
revoke all on public.library_collection,public.collection_file,public.collection_chat from public,anon,authenticated,service_role;

create function public.collection_board_v1(p_owner uuid,p_cmd jsonb)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 action text:=p_cmd->>'op'; target uuid:=(p_cmd->>'id')::uuid; label text:=btrim(p_cmd->>'name');
 files uuid[]; chats uuid[]; n integer;
begin
 if p_owner is null or action is null then raise exception 'Invalid request'; end if;
 if action<>'list' then
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,155));
   if action='create' then
     insert into public.library_collection(user_id,name) values(p_owner,label) returning id into target;
   elsif action in ('add','remove','archive','restore','rename') then
     perform 1 from public.library_collection where id=target and user_id=p_owner and archived=(action='restore') for update;
     if not found then raise exception 'Unavailable collection'; end if;
     if action='rename' then update public.library_collection set name=label where id=target and user_id=p_owner;
     elsif action in ('archive','restore') then
       update public.library_collection set archived=(action='archive') where id=target and user_id=p_owner;
     end if;
   else raise exception 'Unknown command'; end if;
   if action in ('create','add','remove') then
     files:=array(select jsonb_array_elements_text(p_cmd->'files')::uuid);
     chats:=array(select jsonb_array_elements_text(p_cmd->'chats')::uuid);
     n:=cardinality(files)+cardinality(chats);
     if n>100 or (n=0 and action<>'create') then raise exception 'Invalid batch'; end if;
     if (select count(*) from public.item where user_id=p_owner and id=any(files))<>cardinality(files)
       or (select count(*) from public.chat_session where user_id=p_owner and id=any(chats))<>cardinality(chats)
       then raise exception 'Unavailable selection'; end if;
     if action='remove' then
       delete from public.collection_file where user_id=p_owner and collection_id=target and item_id=any(files);
       delete from public.collection_chat where user_id=p_owner and collection_id=target and session_id=any(chats);
     else
       insert into public.collection_file select p_owner,target,unnest(files) on conflict do nothing;
       insert into public.collection_chat select p_owner,target,unnest(chats) on conflict do nothing;
     end if;
   end if;
 end if;
 return jsonb_build_object('changed',target,
   'groups',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'archived',c.archived,
    'files',array(select item_id from public.collection_file where user_id=p_owner and collection_id=c.id order by item_id),
    'chats',array(select session_id from public.collection_chat where user_id=p_owner and collection_id=c.id order by session_id))
    order by lower(c.name),c.id) from public.library_collection c where c.user_id=p_owner),'[]'::jsonb),
   'chats',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'title',coalesce(s.custom_title,left(f.question,90),'Untitled chat'),
    'date',s.created_at) order by s.created_at desc,s.id) from public.chat_session s left join lateral (
      select question from public.chat_turn where session_id=s.id and user_id=p_owner order by created_at,id limit 1
    ) f on true where s.user_id=p_owner),'[]'::jsonb));
end $$;
revoke all on function public.collection_board_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.collection_board_v1(uuid,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
