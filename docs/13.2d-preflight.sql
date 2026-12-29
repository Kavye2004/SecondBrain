-- Read only. Run before and after the missing migrations in your intended Supabase project.
select
  exists (select from information_schema.column_privileges where table_schema='public'
    and table_name='account_profile' and column_name='username' and privilege_type='UPDATE'
    and grantee='service_role') as profile_update_0016,
  exists (select from information_schema.columns where table_schema='public'
    and table_name='item' and column_name='video_cues') as video_0017,
  exists (select from information_schema.columns where table_schema='public'
    and table_name='chat_session' and column_name='pinned') as pinned_0018,
  to_regprocedure('public.search_chat_sessions_v2(uuid,text,integer)') as history_0018,
  to_regprocedure('public.library_catalog_v1(uuid)') as catalog_0019,
  to_regprocedure('public.library_matches_v1(uuid,text)') as matches_0019;

select id,public,file_size_limit,allowed_mime_types
from storage.buckets where id='secondbrain-videos';

select oid::regprocedure as routine,has_function_privilege('service_role',oid,'EXECUTE') as service_access,
       has_function_privilege('anon',oid,'EXECUTE') as anon_access,
       has_function_privilege('authenticated',oid,'EXECUTE') as browser_access
from pg_proc where pronamespace='public'::regnamespace
and proname in ('search_chat_sessions_v2','library_catalog_v1','library_matches_v1');
