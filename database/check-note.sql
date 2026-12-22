-- Read-only diagnostic. Replace the UUID and adjust the phrase if your wording differs.
select i.status,
       case when e.item_id is null then 'missing'
            when e.content_hash=md5(i.extracted_text) then 'current'
            else 'stale' end as item_vector,
       count(*) as notes
from public.item i left join public.item_search_embedding e on e.item_id=i.id
where i.user_id='YOUR_SUPABASE_USER_UUID'::uuid and i.source_type='text'
  and i.extracted_text ilike '%archive slides%'
group by 1,2;
