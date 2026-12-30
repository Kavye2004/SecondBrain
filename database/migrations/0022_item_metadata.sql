-- Part 15.6. Run once after docs/15-6-preflight.sql returns 0022.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public;
do $$begin
 if to_regprocedure('public.collection_board_v1(uuid,jsonb)') is null then raise exception 'Apply 0021 first'; end if;
end$$;

-- Existing summary and tags remain the effective values for every reader.
alter table public.item
 add column summary_manual boolean not null default false,
 add column tags_manual boolean not null default false,
 add column suggested_summary text,
 add column suggested_tags text[],
 add column metadata_version integer not null default 0;

-- Older workers issue direct UPDATEs. Capture only columns named in their SET clause.
-- Explicit user edits already carry a new version. The final trigger runs last by name.
create function public.metadata_guard_v1() returns trigger language plpgsql
security invoker set search_path=pg_catalog,public as $$
begin
 if new.metadata_version<>old.metadata_version then return new; end if;
 if tg_argv[0]='summary' and old.summary_manual then
   new.suggested_summary:=new.summary;
   new.summary:=old.summary;
 elsif tg_argv[0]='tags' and old.tags_manual then
   new.suggested_tags:=new.tags;
   new.tags:=old.tags;
 elsif tg_argv[0]='version' and
   (new.summary,new.tags,new.suggested_summary,new.suggested_tags) is distinct from
   (old.summary,old.tags,old.suggested_summary,old.suggested_tags) then
   new.metadata_version:=old.metadata_version+1;
 end if;
 return new;
end $$;
revoke all on function public.metadata_guard_v1() from public,anon,authenticated;
create trigger metadata_guard_summary before update of summary on public.item
 for each row execute function public.metadata_guard_v1('summary');
create trigger metadata_guard_tags before update of tags on public.item
 for each row execute function public.metadata_guard_v1('tags');
create trigger metadata_guard_version before update of summary,tags on public.item
 for each row execute function public.metadata_guard_v1('version');

create function public.item_metadata_v1(p_owner uuid,p_cmd jsonb) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 k uuid:=(p_cmd->>'id')::uuid;
 action text:=p_cmd->>'op';
 r record;
begin
 if p_owner is null or action is null or action not in ('read','edit') then raise exception 'Invalid request'; end if;
 -- Use a narrow projection even for large transcripts. Lock before the version check.
 select id,summary,tags,summary_manual,tags_manual,suggested_summary,suggested_tags,metadata_version
 into r from public.item where user_id=p_owner and id=k
 and (file_size_bytes is null or raw_file_ref is not null or status<>'processing') for update;
 if not found then return null; end if;
 if action='edit' then
   if r.metadata_version is distinct from (p_cmd->>'version')::integer then
     raise exception 'Changed metadata' using errcode='SB409';
   end if;
   if not (p_cmd ?| array['summary','tags']) then raise exception 'No changes'; end if;
   if p_cmd ? 'summary' then
     if p_cmd->'summary'='null'::jsonb then
       if r.summary_manual then r.summary:=r.suggested_summary; end if;
       r.summary_manual:=false;
       r.suggested_summary:=null;
     else
       if jsonb_typeof(p_cmd->'summary')<>'string' or length(p_cmd->>'summary')>4000 then raise exception 'Invalid summary'; end if;
       if not r.summary_manual then r.suggested_summary:=r.summary; end if;
       r.summary_manual:=true;
       r.summary:=nullif(p_cmd->>'summary','');
     end if;
   end if;
   if p_cmd ? 'tags' then
     if p_cmd->'tags'='null'::jsonb then
       if r.tags_manual then r.tags:=coalesce(r.suggested_tags,'{}'::text[]); end if;
       r.tags_manual:=false;
       r.suggested_tags:=null;
     else
       if jsonb_typeof(p_cmd->'tags')<>'array' or jsonb_array_length(p_cmd->'tags')>24 then raise exception 'Invalid tags'; end if;
       if exists(select from jsonb_array_elements(p_cmd->'tags') as t(v)
         where jsonb_typeof(v)<>'string' or length(v#>>'{}') not between 1 and 48
           or btrim(v#>>'{}')<>(v#>>'{}') or (v#>>'{}') ~ '[[:cntrl:],]|^#') then raise exception 'Invalid tag'; end if;
       if not r.tags_manual then r.suggested_tags:=r.tags; end if;
       r.tags_manual:=true;
       r.tags:=array(select jsonb_array_elements_text(p_cmd->'tags'));
       if (select count(distinct lower(t)) from unnest(r.tags) as t)<>cardinality(r.tags) then raise exception 'Duplicate tag'; end if;
     end if;
   end if;
   update public.item set summary=r.summary,tags=r.tags,summary_manual=r.summary_manual,tags_manual=r.tags_manual,
     suggested_summary=r.suggested_summary,suggested_tags=r.suggested_tags,metadata_version=r.metadata_version+1
     where user_id=p_owner and id=k returning metadata_version into r.metadata_version;
 end if;
 return jsonb_build_object('id',k,'version',r.metadata_version,'summary',r.summary,'tags',r.tags,
   'manualSummary',r.summary_manual,'manualTags',r.tags_manual,
   'suggestedSummary',r.suggested_summary,'suggestedTags',r.suggested_tags);
end $$;
revoke all on function public.item_metadata_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.item_metadata_v1(uuid,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
