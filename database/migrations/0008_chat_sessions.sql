begin;

create table public.chat_session (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  scope text not null default 'all' check (scope = 'all'),
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create index chat_session_list on public.chat_session(user_id, created_at desc, id desc);

-- One row per completed exchange keeps both messages and their citation snapshot atomic.
create table public.chat_turn (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  session_id uuid not null,
  question text not null check (char_length(question) between 1 and 1000),
  result jsonb not null check (
    result ?& array['status','answer','citations'] and
    result->>'status' in ('answered','insufficient_context') and
    jsonb_typeof(result->'answer') = 'string' and
    jsonb_typeof(result->'citations') = 'array'
  ),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (user_id, session_id) references public.chat_session(user_id, id) on delete cascade
);
create index chat_turn_history on public.chat_turn(user_id, session_id, created_at, id);

alter table public.chat_session enable row level security;
alter table public.chat_turn enable row level security;
revoke all on public.chat_session, public.chat_turn from public, anon, authenticated, service_role;
grant select, insert on public.chat_session, public.chat_turn to service_role;
commit;
