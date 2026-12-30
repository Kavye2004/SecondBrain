-- Part 15.7. Run only after the read-only preflight returns 0023.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public;
do $$begin
 if to_regprocedure('public.item_metadata_v1(uuid,jsonb)') is null or
    to_regprocedure('public.collection_board_v1(uuid,jsonb)') is null then
   raise exception 'Check migrations 0021 and 0022 first';
 end if;
end$$;

-- Ordinary links carry no receipt. Removing and adding again invalidates the old Undo.
alter table public.collection_file add column drop_receipt uuid;
alter table public.collection_chat add column drop_receipt uuid;

create function public.collection_drop_v1(p_owner uuid,p_cmd jsonb)
returns jsonb language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 action text:=p_cmd->>'op';
 target uuid:=(p_cmd->>'id')::uuid;
 entry uuid:=(p_cmd->>'entry')::uuid;
 kind text:=p_cmd->>'kind';
 receipt uuid;
 batch jsonb;
 board jsonb;
 already boolean:=false;
begin
 if p_owner is null then raise exception 'Missing owner'; end if;
 if action='list' then
   return public.collection_board_v1(p_owner,'{"op":"list"}'::jsonb);
 end if;
 if entry is null or kind is null or kind not in ('files','chats') or action is null
    or action not in ('drop','drop-new','undo-drop')
    or (action='drop-new')<>(target is null) then raise exception 'Invalid drop'; end if;
 -- Match the lock used by all 0021 writes, including the three-dot picker.
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,155));
 if kind='files' then
   batch:=jsonb_build_object('files',jsonb_build_array(entry),'chats','[]'::jsonb);
   select drop_receipt into receipt from public.collection_file
    where user_id=p_owner and collection_id=target and item_id=entry for update;
 else
   batch:=jsonb_build_object('chats',jsonb_build_array(entry),'files','[]'::jsonb);
   select drop_receipt into receipt from public.collection_chat
    where user_id=p_owner and collection_id=target and session_id=entry for update;
 end if;
 already:=found;
 if action='undo-drop' then
   if receipt is null or receipt is distinct from (p_cmd->>'receipt')::uuid then
     raise exception 'Membership changed';
   end if;
   return public.collection_board_v1(p_owner,batch||jsonb_build_object('op','remove','id',target));
 end if;
 if action='drop-new' then
   board:=public.collection_board_v1(p_owner,batch||jsonb_build_object('op','create','name',p_cmd->>'name'));
   target:=(board->>'changed')::uuid;
 else
   board:=public.collection_board_v1(p_owner,batch||jsonb_build_object('op','add','id',target));
 end if;
 if already then return board||jsonb_build_object('duplicate',true); end if;
 receipt:=gen_random_uuid();
 if kind='files' then
   update public.collection_file set drop_receipt=receipt
    where user_id=p_owner and collection_id=target and item_id=entry;
 else
   update public.collection_chat set drop_receipt=receipt
    where user_id=p_owner and collection_id=target and session_id=entry;
 end if;
 if not found then raise exception 'Selection changed'; end if;
 return board||jsonb_build_object('receipt',receipt);
end $$;
revoke all on function public.collection_drop_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.collection_drop_v1(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
