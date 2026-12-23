-- Run after 0015. Keep browser roles read-only and ownership immutable.
grant update (first_name, last_name, username) on public.account_profile to service_role;
