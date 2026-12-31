-- Part 15.9. Install once after the 0026 preflight. Existing rows are untouched.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public,extensions;
do $$begin
 if obj_description(to_regprocedure('public.chat_context_v1(uuid,jsonb)'),'pg_proc') is distinct from 'SecondBrain prompt mentions v1'
 then raise exception 'Verify migration 0025 first';end if;
end$$;

-- Heavy payloads are out of the active tables. Preserve the original private object.
create table public.library_trash (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 ticket uuid not null unique default gen_random_uuid(),
 moved_at timestamptz not null default clock_timestamp(),
 title text not null, source_type text not null,
 project_id uuid, memberships uuid[] not null, bytes bigint,
 purging boolean not null default false,
 payload jsonb not null, item_vector jsonb, passages jsonb not null,
 check((payload->>'id')::uuid=id and (payload->>'user_id')::uuid=user_id)
);
create index library_trash_owner_time on public.library_trash(user_id,moved_at desc,id desc);
alter table public.library_trash enable row level security;
revoke all on public.library_trash from public,anon,authenticated,service_role;

create function public.library_trash_v1(p_owner uuid,p_cmd jsonb)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public,extensions as $$
declare
 action text:=p_cmd->>'op'; k uuid:=(p_cmd->>'id')::uuid; token uuid:=(p_cmd->>'ticket')::uuid;
 entry public.item%rowtype; saved public.library_trash%rowtype;
 records jsonb; total int; project_lost boolean:=false; restored int;
 term text:=left(btrim(coalesce(p_cmd->>'q','')),120);
begin
 if p_owner is null or action is null then raise exception 'Invalid command';end if;
 if action='list' then
   with found as materialized (
    select t.id,t.ticket,t.title,t.source_type,t.moved_at,t.bytes,t.purging,t.project_id,cardinality(t.memberships) as links
    from public.library_trash t where t.user_id=p_owner and
      (term='' or strpos(lower(t.title),lower(term))>0 or strpos(t.source_type,lower(term))>0)
   ), page as (
    select f.*,p.name as project from found f left join public.project p on p.id=f.project_id and p.user_id=p_owner
    order by f.moved_at desc,f.id desc limit 40 offset greatest(coalesce((p_cmd->>'offset')::int,0),0)
   )
   select (select count(*) from found),coalesce(jsonb_agg(to_jsonb(page) order by moved_at desc,id desc),'[]'::jsonb)
   into total,records from page;
   return jsonb_build_object('rows',records,'total',total);
 end if;
 if k is null then raise exception 'Invalid item';end if;
 -- Match project and collection serialization order before taking the item lock.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,15));
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,155));
 if action='move' then
   select * into entry from public.item where id=k and user_id=p_owner for update;
   if not found then raise exception 'Item unavailable' using errcode='SB404';end if;
   if entry.status='processing' then raise exception 'Processing' using errcode='SB409';end if;
   -- Refuse an unknown dependent table instead of letting a new cascade lose data.
   if exists(select from pg_constraint where contype='f' and confrelid='public.item'::regclass
     and conrelid not in ('public.item_passage'::regclass,'public.item_search_embedding'::regclass,'public.collection_file'::regclass))
   then raise exception 'Review new dependencies' using errcode='SB412';end if;
   insert into public.library_trash(id,user_id,title,source_type,project_id,bytes,payload,item_vector,passages,memberships)
   values(k,p_owner,left(coalesce(nullif(entry.custom_title,''),nullif(entry.title,''),nullif(entry.source_url,''),
       nullif(left(entry.extracted_text,100),''),'Untitled'),512),entry.source_type,entry.project_id,entry.file_size_bytes,
     to_jsonb(entry),(select to_jsonb(v) from public.item_search_embedding v where v.item_id=k),
     coalesce((select jsonb_agg(to_jsonb(x) order by x.pos) from public.item_passage x where x.item_id=k),'[]'::jsonb),
     array(select collection_id from public.collection_file where user_id=p_owner and item_id=k))
   returning ticket into token;
   delete from public.item where id=k and user_id=p_owner;
   if not found then raise exception 'Move failed';end if;
   return jsonb_build_object('id',k,'ticket',token);
 end if;
 select * into saved from public.library_trash where id=k and ticket=token and user_id=p_owner for update;
 if not found then raise exception 'Selection changed' using errcode='SB410';end if;
 if action='restore' then
   if saved.purging then raise exception 'Already deleting' using errcode='SB410';end if;
   entry:=jsonb_populate_record(null::public.item,saved.payload);
   if entry.project_id is not null and not public.project_active_v1(p_owner,entry.project_id) then
     project_lost:=true;entry.project_id:=null;
   end if;
   insert into public.item select (entry).*;
   if saved.item_vector is not null then
     insert into public.item_search_embedding select * from jsonb_populate_record(null::public.item_search_embedding,saved.item_vector);
   end if;
   insert into public.item_passage select * from jsonb_populate_recordset(null::public.item_passage,saved.passages);
   -- A restored membership must not revive a previous drag's Undo receipt.
   insert into public.collection_file(user_id,collection_id,item_id)
    select p_owner,c.id,k from public.library_collection c where c.user_id=p_owner and c.id=any(saved.memberships);
   get diagnostics restored=row_count;
   delete from public.library_trash where id=k and user_id=p_owner and ticket=token;
   return jsonb_build_object('id',k,'unfiled',project_lost,'lost',cardinality(saved.memberships)-restored);
 elsif action='inspect' then
   return jsonb_build_object('source_type',saved.source_type,'raw_file_ref',saved.payload->>'raw_file_ref',
     'status',saved.payload->>'status','file_size_bytes',saved.bytes);
 elsif action='claim' then
   -- Durable boundary before external storage deletion. Retrying the same ticket is safe.
   update public.library_trash set purging=true where user_id=p_owner and id=k and ticket=token;
 elsif action='finish' and saved.purging then
   delete from public.library_trash where user_id=p_owner and id=k and ticket=token;
 else raise exception 'Invalid transition';end if;
 return jsonb_build_object('id',k);
end$$;
revoke all on function public.library_trash_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.library_trash_v1(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
