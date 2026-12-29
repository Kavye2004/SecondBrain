-- Part 13.2B. Keep the previous RPC for older clients.
begin;
alter table public.chat_session add column if not exists pinned boolean not null default false;
grant update (pinned), delete on public.chat_session to service_role;

-- Filter before paginating. Literal matching keeps %, _ and quotes ordinary text.
create or replace function public.search_chat_sessions_v2(p_owner uuid, p_query text, p_offset integer)
returns table (
  id uuid, scope text, created_at timestamptz, custom_title text,
  first_question text, last_activity timestamptz, pinned boolean
)
language sql stable security invoker
set search_path = pg_catalog, public
as $$
  select s.id, s.scope, s.created_at, s.custom_title, first_turn.question,
         coalesce(last_turn.created_at, s.created_at) as last_activity, s.pinned
  from public.chat_session s
  left join lateral (
    select t.question from public.chat_turn t
    where t.user_id = p_owner and t.session_id = s.id
    order by t.created_at, t.id limit 1
  ) first_turn on true
  left join lateral (
    select t.created_at from public.chat_turn t
    where t.user_id = p_owner and t.session_id = s.id
    order by t.created_at desc, t.id desc limit 1
  ) last_turn on true
  where s.user_id = p_owner and (
    p_query = '' or strpos(lower(s.custom_title), lower(p_query)) > 0
    or exists (
      select 1 from public.chat_turn t
      where t.user_id = p_owner and t.session_id = s.id
        and (strpos(lower(t.question), lower(p_query)) > 0
          or strpos(lower(t.result->>'answer'), lower(p_query)) > 0)
    )
  )
  order by s.pinned desc, last_activity desc, s.id desc
  limit 50 offset greatest(p_offset, 0);
$$;
revoke all on function public.search_chat_sessions_v2(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.search_chat_sessions_v2(uuid, text, integer) to service_role;
commit;
