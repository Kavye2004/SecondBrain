-- Read only. A partial or incompatible installation needs investigation.
with objects as (
 select to_regprocedure('public.project_board_v1(uuid,jsonb)') is not null as projects,
 to_regprocedure('public.collection_board_v1(uuid,jsonb)') as rpc,
 to_regclass('public.library_collection') as groups_table,
 to_regclass('public.collection_file') as file_table,
 to_regclass('public.collection_chat') as chat_table,
 to_regclass('public.collection_item_owner_key') as item_key
)
select projects as m0020,case
 when not projects then 'STOP'
 when num_nonnulls(rpc,groups_table,file_table,chat_table,item_key)=0 then '0021'
 when num_nonnulls(rpc,groups_table,file_table,chat_table,item_key)=5
 and (select count(*) from pg_class where oid in (groups_table,file_table,chat_table) and relrowsecurity)=3
 and has_function_privilege('service_role',rpc,'EXECUTE')
 and not has_function_privilege('anon',rpc,'EXECUTE')
 and not has_function_privilege('authenticated',rpc,'EXECUTE') then 'DONE'
 else 'STOP' end as next_step from objects;
