-- Read only. Run in the same Supabase project as the Part 15.9 application.
with state as (
 select to_regprocedure('public.library_trash_v1(uuid,jsonb)') as prior,
 to_regprocedure('public.source_relationships(uuid)') as graph,
 to_regprocedure('public.duplicate_review_v1(uuid,jsonb)') as rpc,
 to_regclass('public.duplicate_keep') as decisions,
 to_regprocedure('public.duplicate_cleanup_v1()') as cleanup
)
select case
 when prior is null or graph is null or to_regclass('public.library_trash') is null
    or to_regclass('public.collection_file') is null then 'STOP'
 when rpc is null and decisions is null and cleanup is null then '0027'
 when rpc is not null and decisions is not null and cleanup is not null
   and exists(select from pg_class where oid=decisions and relrowsecurity)
   and exists(select from pg_trigger where tgrelid=to_regclass('public.item') and tgfoid=cleanup and tgenabled in ('O','A'))
   and has_function_privilege('service_role',rpc,'EXECUTE')
   and not has_function_privilege('anon',rpc,'EXECUTE')
   and not has_function_privilege('authenticated',rpc,'EXECUTE')
   and not has_table_privilege('anon',decisions,'SELECT')
   and not has_table_privilege('authenticated',decisions,'SELECT')
 then 'DONE' else 'STOP' end as next_step from state;
