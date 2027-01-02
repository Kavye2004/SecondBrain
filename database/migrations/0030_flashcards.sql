-- Part 18.2. Install after 0029. Repeating this migration stops before changing the deck.
begin;
set local lock_timeout='5s';
set local search_path=pg_catalog,public;
do $$begin
 if obj_description(to_regprocedure('public.reply_style_v1(uuid,jsonb)'),'pg_proc') is distinct from 'SecondBrain reply style v1'
 then raise exception 'Verify migration 0029 first';end if;
end$$;
-- An item moves between item and library_trash. Its owner stays the same.
create table public.flashcard_deck(
 user_id uuid not null references auth.users(id) on delete cascade,
 item_id uuid not null,
 revision integer not null check(revision>0),
 cards jsonb not null check(jsonb_typeof(cards)='array' and jsonb_array_length(cards)<=100),
 primary key(user_id,item_id)
);
alter table public.flashcard_deck enable row level security;
revoke all on public.flashcard_deck from public,anon,authenticated,service_role;

create function public.flashcard_cleanup_v1() returns trigger language plpgsql security definer
set search_path=pg_catalog,public as $$
begin
 if not exists(select 1 from public.item where user_id=old.user_id and id=old.id)
 and not exists(select 1 from public.library_trash where user_id=old.user_id and id=old.id) then
   delete from public.flashcard_deck where user_id=old.user_id and item_id=old.id;
 end if;
 return old;
end$$;
revoke all on function public.flashcard_cleanup_v1() from public,anon,authenticated,service_role;
create trigger retire_flashcards after delete on public.item for each row execute function public.flashcard_cleanup_v1();
create trigger purge_flashcards after delete on public.library_trash for each row execute function public.flashcard_cleanup_v1();

-- Snapshot and compare-and-swap are backend-only. The item lock serializes saves
-- against trash and keeps the source revision stable through the deck write.
create function public.flashcards_v1(p_owner uuid,p_item uuid,p_cmd jsonb) returns jsonb
language plpgsql volatile security definer set search_path=pg_catalog,public as $$
declare
 d public.flashcard_deck%rowtype;
 src jsonb;
 stamp text;
 c jsonb;
begin
 if p_cmd='{"op":"get"}'::jsonb then
   select i.xmin::text,jsonb_build_object('source_type',i.source_type,'extracted_text',i.extracted_text,'video_cues',i.video_cues)
     into stamp,src from public.item i where i.user_id=p_owner and i.id=p_item and i.status='ready' for share;
 elsif p_cmd->>'op'='save' and p_cmd-array['op','stamp','revision','cards']='{}'::jsonb
   and jsonb_typeof(p_cmd->'cards')='array' and jsonb_array_length(p_cmd->'cards')<=100 then
   select i.xmin::text into stamp from public.item i where i.user_id=p_owner and i.id=p_item and i.status='ready' for update;
 else raise exception 'Invalid command';end if;
 if stamp is null then raise exception 'Source unavailable' using errcode='SB404';end if;
 select * into d from public.flashcard_deck where user_id=p_owner and item_id=p_item;
 if src is not null then
   return jsonb_build_object('source',src,'stamp',stamp,'revision',coalesce(d.revision,0),'cards',coalesce(d.cards,'[]'));
 end if;
 if stamp is distinct from p_cmd->>'stamp' or to_jsonb(coalesce(d.revision,0)) is distinct from p_cmd->'revision'
 then raise exception 'Changed' using errcode='SB409';end if;
 for c in select value from jsonb_array_elements(p_cmd->'cards') loop
   if jsonb_typeof(c)<>'object' or not (c ?& array['id','front','back','anchor'])
    or c-array['id','front','back','anchor']<>'{}'::jsonb or jsonb_typeof(c->'anchor')<>'object'
    or jsonb_typeof(c->'front')<>'string' or jsonb_typeof(c->'back')<>'string'
    or length(btrim(c->>'front')) not between 1 and 320 or length(btrim(c->>'back')) not between 1 and 1200
    or length(c::text)>16000 then raise exception 'Bad card';end if;
 end loop;
 insert into public.flashcard_deck(user_id,item_id,revision,cards) values(p_owner,p_item,1,p_cmd->'cards')
 on conflict(user_id,item_id) do update set revision=flashcard_deck.revision+1,cards=excluded.cards returning * into d;
 return jsonb_build_object('revision',d.revision,'cards',d.cards);
end$$;
revoke all on function public.flashcards_v1(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.flashcards_v1(uuid,uuid,jsonb) to service_role;
comment on function public.flashcards_v1(uuid,uuid,jsonb) is 'SecondBrain flashcards v1';
notify pgrst,'reload schema';
commit;
