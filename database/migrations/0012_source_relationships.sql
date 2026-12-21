-- Part 11. Run once after 0011. Read-only, derived on demand.
begin;
create function public.source_relationships(p_owner uuid)
returns jsonb
language sql stable security invoker
set search_path = pg_catalog, public, extensions
as $$
  with candidates as materialized (
    select i.id, i.created_at, e.embedding, e.content_hash
    from public.item i join public.item_search_embedding e on e.item_id = i.id
    where i.user_id = p_owner and i.status = 'ready'
      and e.content_hash = md5(i.extracted_text)
      and length(btrim(i.extracted_text)) > 0
    order by i.created_at desc, i.id limit 201
  ), eligible as materialized (
    select * from candidates order by created_at desc, id limit 200
  ), pairs as materialized (
    select l.id as a, r.id as b, 1 - (l.embedding <=> r.embedding) as similarity,
           l.content_hash = r.content_hash as matching_hash
    from eligible l join eligible r on l.id < r.id
  ), ranked as (
    select src, dst, similarity, matching_hash,
      row_number() over (partition by src order by matching_hash desc, similarity desc, dst) as pos
    from pairs cross join lateral (values (a,b),(b,a)) as directions(src,dst)
    where similarity between 0.65 and 1.000001
  ), mutual as (
    select least(src,dst) as a, greatest(src,dst) as b,
           least(1.0,max(similarity)) as score, bool_and(matching_hash) as matching_hash
    from ranked where pos <= 4
    group by least(src,dst), greatest(src,dst)
    having count(*) = 2
  )
  select jsonb_build_object(
    'indexed', (select count(*) from eligible),
    'limited', (select count(*) > 200 from candidates),
    'links', coalesce((
      select jsonb_agg(jsonb_build_object('a',m.a,'b',m.b,'score',m.score,
        'same', case when m.matching_hash then l.extracted_text = r.extracted_text else false end)
        order by m.score desc, m.a, m.b)
      from mutual m
      join public.item l on l.id=m.a and l.user_id=p_owner
      join public.item r on r.id=m.b and r.user_id=p_owner
    ),'[]'::jsonb)
  );
$$;
revoke all on function public.source_relationships(uuid) from public, anon, authenticated;
grant execute on function public.source_relationships(uuid) to service_role;
commit;
