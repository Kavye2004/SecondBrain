-- Part 15.11. Read-only, scoped to the account verified by Fastify.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public,extensions;
do $$begin
 if to_regprocedure('public.duplicate_review_v1(uuid,jsonb)') is null then raise exception 'Check 0027 first';end if;
end$$;

create function public.workspace_export_v1(p_owner uuid,p_cmd jsonb) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,extensions as $$
declare
 op text:=p_cmd->>'op'; key_id uuid:=(p_cmd->>'id')::uuid;
 include_deleted boolean:=coalesce((p_cmd->>'trash')::boolean,false);
 from_bin boolean:=coalesce((p_cmd->>'bin')::boolean,false);
 vectors boolean:=coalesce((p_cmd->>'vectors')::boolean,false);
 result jsonb; source jsonb; vec jsonb; chunks jsonb; moved timestamptz; previous uuid[];
begin
 if p_owner is null or op is null then raise exception 'Invalid scope'; end if;
 if op='index' then
   with projects as materialized (
     select p.id,p.name,p.parent_id,p.trashed from public.project p where p.user_id=p_owner
      and (include_deleted or public.project_active_v1(p_owner,p.id))
   ), files as materialized (
     select i.id,i.project_id,i.source_type,i.status,false bin,i.raw_file_ref is not null original,
       i.file_size_bytes bytes from public.item i where i.user_id=p_owner
       and (i.project_id is null or i.project_id in (select id from projects))
     union all
     select t.id,t.project_id,t.source_type,t.payload->>'status',true,t.payload->>'raw_file_ref' is not null,t.bytes
      from public.library_trash t where include_deleted and t.user_id=p_owner and not t.purging
   ), chats as materialized (
     select s.id,s.project_id from public.chat_session s where s.user_id=p_owner
       and (s.project_id is null or s.project_id in (select id from projects))
   ), groupset as (
     select c.id,c.name,c.archived,
       array(select f.item_id from public.collection_file f where f.user_id=p_owner and f.collection_id=c.id
        and f.item_id in (select id from files where not bin) order by f.item_id) files,
       array(select h.session_id from public.collection_chat h where h.user_id=p_owner and h.collection_id=c.id
        and h.session_id in (select id from chats) order by h.session_id) chats
     from public.library_collection c where c.user_id=p_owner
   )
   select jsonb_build_object(
    'schema','secondbrain.workspace/1','started_at',statement_timestamp(),
    'profile',(select jsonb_build_object('first_name',a.first_name,'last_name',a.last_name,'username',a.username,'created_at',a.created_at)
      from public.account_profile a where a.user_id=p_owner),
    'projects',coalesce((select jsonb_agg(p order by p.id) from projects p),'[]'),
    'collections',coalesce((select jsonb_agg(c order by c.id) from groupset c),'[]'),
    'items',coalesce((select jsonb_agg(f order by f.bin,f.id) from files f),'[]'),
    'chats',coalesce((select jsonb_agg(h order by h.id) from chats h),'[]'),
    'kept_pairs',coalesce((select jsonb_agg(jsonb_build_array(d.a,d.b) order by d.a,d.b)
     from public.duplicate_keep d where d.user_id=p_owner and d.a in(select id from files)
      and d.b in(select id from files)),'[]')
   ) into result;
   return result;
 end if;
 if op='chat' then
   select jsonb_build_object('id',s.id,'created_at',s.created_at,'scope',s.scope,'custom_title',s.custom_title,
      'pinned',s.pinned,'project_id',s.project_id,'context_ids',s.context_ids,
      'turns',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'created_at',t.created_at,
        'question',t.question,'result',t.result) order by t.created_at,t.id)
        from public.chat_turn t where t.user_id=p_owner and t.session_id=s.id),'[]'))
    into result from public.chat_session s where s.user_id=p_owner and s.id=key_id
      and (include_deleted or s.project_id is null or public.project_active_v1(p_owner,s.project_id));
   if result is null then raise exception 'Unavailable' using errcode='SB404';end if;
   return result;
 end if;
 if op not in ('item','file') or (from_bin and not include_deleted) then raise exception 'Invalid selection' using errcode='SB404'; end if;
 if from_bin then
   select t.payload,t.moved_at,t.memberships,case when vectors then t.item_vector end,case when vectors then t.passages end
    into source,moved,previous,vec,chunks from public.library_trash t
    where t.id=key_id and t.user_id=p_owner and not t.purging;
 else
   select to_jsonb(i) into source from public.item i where i.id=key_id and i.user_id=p_owner
     and (include_deleted or i.project_id is null or public.project_active_v1(p_owner,i.project_id));
   if source is not null and vectors then
     select to_jsonb(v) into vec from public.item_search_embedding v where v.item_id=key_id;
     select jsonb_agg(to_jsonb(p) order by p.pos) into chunks from public.item_passage p where p.item_id=key_id;
   end if;
 end if;
 if source is null or source->>'user_id' is distinct from p_owner::text or source->>'id' is distinct from key_id::text
 then raise exception 'Unavailable' using errcode='SB404'; end if;
 -- The server resolves this reference internally. It never crosses the browser boundary.
 if op='file' then
   return jsonb_build_object('type',source->'source_type','path',source->'raw_file_ref','bytes',source->'file_size_bytes');
 end if;
 select jsonb_object_agg(k,v) into result from jsonb_each(source) f(k,v)
 where k in ('id','project_id','created_at','custom_title','title','source_type','source_url','status',
   'summary','tags','summary_manual','tags_manual','suggested_tags','suggested_summary',
   'extracted_text','file_size_bytes','video_cues');
 result:=result||jsonb_build_object('moved_at',moved,'previous_collections',previous,'has_original',source->>'raw_file_ref' is not null);
 if vectors then
   result:=result||jsonb_build_object('search',jsonb_build_object(
    'dimensions',768,'embedding',(vec->>'embedding')::jsonb,'content_hash',vec->'content_hash',
    'passages',coalesce((select jsonb_agg(jsonb_build_object('pos',e->'pos','size',e->'size',
      'content_hash',e->'content_hash','embedding',(e->>'embedding')::jsonb) order by (e->>'pos')::int)
      from jsonb_array_elements(chunks) e),'[]')));
 end if;
 return result;
end$$;
revoke all on function public.workspace_export_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.workspace_export_v1(uuid,jsonb) to service_role;
comment on function public.workspace_export_v1(uuid,jsonb) is 'SecondBrain portable workspace v1';
notify pgrst,'reload schema';
commit;
