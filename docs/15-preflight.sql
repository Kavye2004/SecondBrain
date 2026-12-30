-- Read only. Run in Supabase SQL Editor before and after 0020.
select case
  when to_regclass('public.project') is not null and
       to_regprocedure('public.project_board_v1(uuid,jsonb)') is not null and
       to_regprocedure('public.project_finish_v1(uuid,uuid,uuid,boolean,text,text,jsonb)') is not null
    then 'DONE'
  when to_regclass('public.project') is not null or exists(
    select 1 from information_schema.columns where table_schema='public' and table_name='chat_session' and column_name='project_id')
    then 'STOP - review existing project schema'
  when exists(select 1 from public.item where project_id is not null)
    then 'STOP - review existing assignments'
  when to_regprocedure('public.library_catalog_v1(uuid)') is null or
       to_regprocedure('public.search_chat_sessions_v2(uuid,text,integer)') is null or
       not exists(select from pg_proc where pronamespace='public'::regnamespace and proname='rank_passages')
    then 'STOP - missing prerequisites'
  else '0020' end as next_step,
  (select count(*) from public.item where project_id is not null) as assigned_files;
