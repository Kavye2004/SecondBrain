-- Read only. Run again after installing the indicated migrations.
with status as (
 select to_regprocedure('public.collection_drop_v1(uuid,jsonb)') is not null as m0023,
 to_regprocedure('public.chat_context_v1(uuid,jsonb)') as rpc,
 to_regprocedure('public.detach_chat_v1()') as cleanup,
 to_regclass('public.session_context_sources') as idx,
 exists(select from pg_attribute where attrelid=to_regclass('public.chat_session') and attname='context_ids' and not attisdropped) as field
)
select m0023,field,case when not m0023 then 'STOP'
 when not field and rpc is null and cleanup is null and idx is null then '0024+0025'
 when field and rpc is not null and idx is not null and exists(select from pg_trigger where
 tgrelid=to_regclass('public.chat_session') and tgname='chat_context_cleanup' and tgfoid=cleanup and tgenabled in ('O','A'))
 and has_function_privilege('service_role',rpc,'EXECUTE')
 and not has_function_privilege('anon',rpc,'EXECUTE') and not has_function_privilege('authenticated',rpc,'EXECUTE')
 then case when obj_description(rpc,'pg_proc')='SecondBrain prompt mentions v1' then 'DONE' else '0025' end else 'STOP' end as next_step from status;
