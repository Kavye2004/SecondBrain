-- Read-only. Any partial or unexpected installation should be reviewed.
with state as (
 select to_regprocedure('public.flashcards_v1(uuid,uuid,jsonb)') rpc,
 to_regclass('public.flashcard_deck') deck,
 to_regprocedure('public.flashcard_cleanup_v1()') cleanup
)
select case
 when obj_description(to_regprocedure('public.reply_style_v1(uuid,jsonb)'),'pg_proc') is distinct from 'SecondBrain reply style v1'
 or to_regclass('public.library_trash') is null then 'STOP'
 when rpc is null and deck is null and cleanup is null then '0030'
 when rpc is not null and deck is not null and cleanup is not null
  and exists(select from pg_class where oid=deck and relrowsecurity)
  and obj_description(rpc,'pg_proc')='SecondBrain flashcards v1'
  and (select count(*) from pg_trigger where tgfoid=cleanup and tgenabled in ('O','A')
    and (tgrelid,tgname) in (('public.item'::regclass,'retire_flashcards'),(to_regclass('public.library_trash'),'purge_flashcards')))=2
  and has_function_privilege('service_role',rpc,'EXECUTE')
  and not has_function_privilege('anon',rpc,'EXECUTE')
  and not has_function_privilege('authenticated',rpc,'EXECUTE')
  and not has_table_privilege('anon',deck,'SELECT,INSERT,UPDATE,DELETE')
  and not has_table_privilege('authenticated',deck,'SELECT,INSERT,UPDATE,DELETE')
 then 'DONE' else 'STOP' end as next_step from state;
