-- Read-only installation and permission checks.
with objects as (
 select to_regprocedure('public.collection_board_v1(uuid,jsonb)') is not null as collections,
 to_regprocedure('public.item_metadata_v1(uuid,jsonb)') as rpc,
 to_regprocedure('public.metadata_guard_v1()') as guard,
 (select count(*) from pg_attribute where attrelid=to_regclass('public.item') and not attisdropped
   and attname in ('summary_manual','tags_manual','suggested_summary','suggested_tags','metadata_version')) as fields
), checks as (
 select *, (select count(*) from pg_trigger where tgrelid=to_regclass('public.item') and tgfoid=guard
  and tgenabled in ('O','A') and tgname in ('metadata_guard_summary','metadata_guard_tags','metadata_guard_version')) as protections
 from objects
)
select collections as m0021,fields,protections,case
 when not collections then 'STOP'
 when rpc is null and guard is null and fields=0 then '0022'
 when rpc is not null and fields=5 and protections=3 and has_function_privilege('service_role',rpc,'EXECUTE')
   and not has_function_privilege('anon',rpc,'EXECUTE') and not has_function_privilege('authenticated',rpc,'EXECUTE') then 'DONE'
 else 'STOP' end as next_step from checks;
