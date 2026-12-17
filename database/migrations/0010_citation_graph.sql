-- Apply once after 0009. Read existing evidence without a second store.
begin;
create function public.citation_graph(p_owner uuid, p_offset integer)
returns table(id uuid, custom_title text, first_question text, links jsonb)
language sql stable security invoker
set search_path = pg_catalog, public
as $$
  select s.id, s.custom_title, s.first_question,
    coalesce((
      select jsonb_agg(to_jsonb(edge) order by edge.turns desc, edge.item_id)
      from (
        select i.id as item_id, count(distinct t.id) as turns
        from public.chat_turn t
        cross join lateral jsonb_array_elements(
          case when jsonb_typeof(t.result->'citations') = 'array'
            then t.result->'citations' else '[]'::jsonb end
        ) c
        join public.item i on i.id::text = c->>'item_id'
          and i.user_id = p_owner and i.status = 'ready'
        where t.session_id = s.id and t.user_id = p_owner
          and t.result->>'status' = 'answered'
        group by i.id
      ) edge
    ), '[]'::jsonb)
  from public.search_chat_sessions(p_owner, '', p_offset) s
  order by s.last_activity desc, s.id desc;
$$;
revoke all on function public.citation_graph(uuid, integer) from public, anon, authenticated;
grant execute on function public.citation_graph(uuid, integer) to service_role;
commit;
