-- Read only. Run before and after installing 0023.
with objects as (
 select to_regprocedure('public.collection_board_v1(uuid,jsonb)') is not null as m0021,
        to_regprocedure('public.item_metadata_v1(uuid,jsonb)') is not null as m0022,
        to_regprocedure('public.collection_drop_v1(uuid,jsonb)') as rpc,
        count(*) as fields, count(*) filter(where atttypid='uuid'::regtype and not attnotnull) as valid
 from pg_attribute where attrelid in (to_regclass('public.collection_chat'),to_regclass('public.collection_file'))
 and attname='drop_receipt' and not attisdropped
)
select m0021,m0022,fields,case
 when not (m0021 and m0022) then 'STOP'
 when rpc is null and fields=0 then '0023'
 when rpc is not null and valid=2 and has_function_privilege('service_role',rpc,'EXECUTE')
  and not has_function_privilege('anon',rpc,'EXECUTE') and not has_function_privilege('authenticated',rpc,'EXECUTE') then 'DONE'
 else 'STOP' end as next_step from objects;
