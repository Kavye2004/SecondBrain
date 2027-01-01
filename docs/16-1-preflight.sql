-- Read only. Check export and access to preferences.
with state as (
 select to_regprocedure('public.reply_style_v1(uuid,jsonb)') rpc,
 to_regclass('public.reply_style') prefs
)
select case
 when to_regprocedure('public.workspace_export_v1(uuid,jsonb)') is null then 'STOP'
 when rpc is null and prefs is null then '0029'
 when rpc is not null and prefs is not null
  and exists(select from pg_class where oid=prefs and relrowsecurity)
  and obj_description(rpc,'pg_proc')='SecondBrain reply style v1'
  and has_function_privilege('service_role',rpc,'EXECUTE')
  and not has_function_privilege('anon',rpc,'EXECUTE')
  and not has_function_privilege('authenticated',rpc,'EXECUTE')
  and not has_table_privilege('anon',prefs,'SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('authenticated',prefs,'SELECT,INSERT,UPDATE,DELETE')
 then 'DONE' else 'STOP' end as next_step from state;
