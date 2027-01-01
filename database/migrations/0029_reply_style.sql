-- Part 16.1. No writes to existing items, profiles or chat history.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public;
do $$begin
 if to_regprocedure('public.workspace_export_v1(uuid,jsonb)') is null then raise exception 'Check 0028 first';end if;
end$$;
create table public.reply_style(
 user_id uuid primary key references auth.users(id) on delete cascade,
 detail text check(detail in ('brief','deep')),
 format text check(format in ('paragraphs','bullets')),
 revision integer not null check(revision>0)
);
alter table public.reply_style enable row level security;
revoke all on public.reply_style from public,anon,authenticated,service_role;
create function public.reply_style_v1(p_owner uuid,p_cmd jsonb) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 current_style public.reply_style%rowtype;
 action text:=p_cmd->>'op'; prefs jsonb:=p_cmd->'style';
begin
 if p_owner is null or jsonb_typeof(p_cmd) is distinct from 'object' then raise exception 'Bad command';end if;
 if action='get' and p_cmd-'op'='{}'::jsonb then
   select * into current_style from public.reply_style where user_id=p_owner;
 elsif action='save' and p_cmd-array['op','revision','style']='{}'::jsonb
   and jsonb_typeof(p_cmd->'revision')='number' and (p_cmd->>'revision') ~ '^[0-9]+$'
   and jsonb_typeof(prefs)='object' and prefs-array['detail','format']='{}'::jsonb
   and (not prefs?'detail' or prefs->>'detail' in ('brief','deep'))
   and (not prefs?'format' or prefs->>'format' in ('paragraphs','bullets')) then
   perform pg_advisory_xact_lock(hashtextextended(p_owner::text,161));
   select * into current_style from public.reply_style where user_id=p_owner for update;
   if coalesce(current_style.revision,0)<>(p_cmd->>'revision')::int then
     raise exception 'Changed' using errcode='SB409';
   end if;
   insert into public.reply_style(user_id,detail,format,revision) values(p_owner,prefs->>'detail',prefs->>'format',1)
   on conflict(user_id) do update set detail=excluded.detail,format=excluded.format,revision=reply_style.revision+1
   returning * into current_style;
 else raise exception 'Bad command';end if;
 return jsonb_build_object('revision',coalesce(current_style.revision,0),
   'style',jsonb_strip_nulls(jsonb_build_object('detail',current_style.detail,'format',current_style.format)));
end$$;
revoke all on function public.reply_style_v1(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.reply_style_v1(uuid,jsonb) to service_role;
comment on function public.reply_style_v1(uuid,jsonb) is 'SecondBrain reply style v1';
notify pgrst,'reload schema';
commit;
