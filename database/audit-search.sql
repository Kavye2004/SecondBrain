-- Read only. Replace the placeholder with your own Supabase Auth UUID.
with inventory as (
  select i.source_type,
    case when i.status <> 'ready' then 'status: ' || i.status
         when coalesce(i.extracted_text,'') !~ '[^[:space:]]' then 'empty text'
         when e.item_id is null then 'missing item vector'
         when e.content_hash <> md5(i.extracted_text) then 'stale item vector'
         when exists (select 1 from public.item_passage p where p.item_id=i.id and p.content_hash=e.content_hash)
           then 'indexed with passages'
         when length(i.extracted_text)>1200 then 'indexed opening only'
         else 'indexed short item' end as coverage
  from public.item i left join public.item_search_embedding e on e.item_id=i.id
  where i.user_id='YOUR_SUPABASE_USER_UUID'::uuid
)
select source_type,coverage,count(*) as items from inventory group by 1,2 order by 1,2;

-- Run after backfill. Probe a late passage with its own vector, without exposing the body.
-- Identical vectors can tie. Inspect a tie before diagnosing a retrieval failure.
with probe as (
  select i.user_id,i.id,p.embedding,substr(i.extracted_text,p.pos+1,p.size) as expected,p.pos
  from public.item i join public.item_passage p on p.item_id=i.id
  where i.user_id='YOUR_SUPABASE_USER_UUID'::uuid and i.status='ready'
    and p.content_hash=md5(i.extracted_text) and p.pos>3500
  order by p.pos desc limit 1
)
select probe.pos as late_offset, hit.passage=probe.expected as same_passage,hit.similarity
from probe left join lateral public.rank_passages(probe.user_id,probe.embedding,1,array[probe.id]) hit on true;
