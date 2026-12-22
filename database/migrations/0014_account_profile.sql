-- Owner-run once. Keep existing identities and their item ownership unchanged.
begin;
create table public.account_profile (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username collate "C" ~ '^[a-z0-9_]{3,30}$'),
  first_name text not null check (char_length(first_name) between 1 and 60 and btrim(first_name) <> '' and first_name !~ '[[:cntrl:]]'),
  last_name text check (char_length(last_name) between 1 and 60 and btrim(last_name) <> '' and last_name !~ '[[:cntrl:]]'),
  created_at timestamptz not null default now()
);
alter table public.account_profile enable row level security;
revoke all on public.account_profile from public, anon, authenticated, service_role;
grant select on public.account_profile to authenticated;
create policy read_self on public.account_profile for select to authenticated
  using ((select auth.uid()) = user_id);
-- Only Fastify creates profiles, after verifying the owner. No public directory.
grant select, insert on public.account_profile to service_role;
commit;
