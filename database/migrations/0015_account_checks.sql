-- Apply after 0014. Existing handles stay exactly as stored unless the owner
-- explicitly restores their capitalization. Matching and reservation differ.
begin;
alter table public.account_profile drop constraint account_profile_username_check;
alter table public.account_profile add constraint account_profile_username_check
  check (username collate "C" ~ '^[A-Za-z0-9_]{3,30}$');
create unique index account_profile_reserved on public.account_profile (lower(username collate "C"));

-- The API also requires a server-approved session in account mode.
create table public.web_login (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  verified_at timestamptz not null default now()
);
alter table public.web_login enable row level security;
revoke all on public.web_login from public, anon, authenticated, service_role;
grant select, insert on public.web_login to service_role;

-- Existing verified password users can recover before completing their profile.
create function public.sb_recovery_owner(address text) returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from auth.users
   where lower(email) = lower(address) and email_confirmed_at is not null
     and deleted_at is null and coalesce(encrypted_password, '') <> ''
     and (banned_until is null or banned_until <= now())
     and is_sso_user is false
   limit 1
$$;
revoke all on function public.sb_recovery_owner(text) from public, anon, authenticated;
grant execute on function public.sb_recovery_owner(text) to service_role;
commit;
