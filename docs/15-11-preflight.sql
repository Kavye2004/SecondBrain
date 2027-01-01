-- Read only. Check Part 15.10 and service-only access.
with state as (select to_regprocedure('public.workspace_export_v1(uuid,jsonb)') rpc)
select case when to_regprocedure('public.duplicate_review_v1(uuid,jsonb)') is null
 or to_regclass('public.library_trash') is null or to_regclass('public.item_passage') is null then 'STOP'
 when rpc is null then '0028'
 when has_function_privilege('service_role',rpc,'EXECUTE')
 and not has_function_privilege('anon',rpc,'EXECUTE') and not has_function_privilege('authenticated',rpc,'EXECUTE')
 and exists(select from pg_proc where oid=rpc and provolatile='s' and prosecdef)
 and obj_description(rpc,'pg_proc')='SecondBrain portable workspace v1' then 'DONE'
 else 'STOP' end as next_step from state;
