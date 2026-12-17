-- A worker can still replace the extracted title while the owner edits the label.
begin;
alter table public.item add column custom_title text
  check (custom_title is null or (char_length(btrim(custom_title)) between 1 and 120
    and custom_title !~ '[[:cntrl:]]'));
grant update (custom_title) on public.item to service_role;
commit;
