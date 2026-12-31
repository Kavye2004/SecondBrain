-- Read only. STOP means inspect the project before changing anything.
with state as (
 select obj_description(to_regprocedure('public.chat_context_v1(uuid,jsonb)'),'pg_proc')='SecondBrain prompt mentions v1' as m0025,
 to_regprocedure('public.library_trash_v1(uuid,jsonb)') as rpc,
 to_regclass('public.library_trash') as bin,to_regclass('public.library_trash_owner_time') as idx
)
select m0025,case
 when m0025 is not true or to_regclass('public.item_passage') is null or to_regclass('public.collection_file') is null
  or to_regclass('public.item_search_embedding') is null then 'STOP'
 when rpc is null and bin is null and idx is null then '0026'
 when rpc is not null and bin is not null and idx is not null
  and exists(select from pg_class where oid=bin and relrowsecurity)
  and exists(select from pg_attribute where attrelid=bin and attname='purging' and not attisdropped)
  and has_function_privilege('service_role',rpc,'EXECUTE')
  and not has_function_privilege('anon',rpc,'EXECUTE') and not has_function_privilege('authenticated',rpc,'EXECUTE')
  and not has_table_privilege('anon',bin,'SELECT') and not has_table_privilege('authenticated',bin,'SELECT')
 then 'DONE' else 'STOP' end as next_step from state;
