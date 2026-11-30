-- Public catalog reads use the caller's existing table policies and sale-price rules.
create function public.list_home_catalog_page(
  p_sale_only boolean, p_store_ids uuid[], p_filter_stores boolean,
  p_search text, p_input text, p_category text, p_sort text,
  p_after jsonb default null, p_limit integer default 6
) returns jsonb
language sql stable security invoker
set search_path = pg_catalog, public
as $$
  with sale as materialized (
    select * from public.list_product_price_summaries(null)
  ), preferred as materialized (
    select s.* from public.list_product_price_summaries(p_store_ids) s
    where cardinality(p_store_ids) > 0
  ), scoped as materialized (
    select p.id, p.english_name, p.korean_name, p.unit, p.thumbnail_url, p.category,
           s as sale, f as preferred,
           case when f.best_store_id is null then 1 else 0 end as store_rank,
           coalesce(f.current_price, s.current_price)::float8 as price,
           (case when f.current_price is not null then f.previous_price else s.previous_price end)::float8 as previous,
           coalesce(nullif(trim(p.english_name), ''), nullif(trim(p.korean_name), ''), 'Unnamed product') as display_name
    from public.products p
    left join sale s on s.product_id = p.id
    left join preferred f on f.product_id = p.id
    where (not p_sale_only or s.product_id is not null)
      and (not p_filter_stores or f.product_id is not null)
      and (p_search = '' or strpos(lower(p.english_name), lower(p_search)) > 0
                         or strpos(lower(p.korean_name), lower(p_search)) > 0
                         or strpos(lower(p.category), lower(p_search)) > 0)
      and (p_input = '' or strpos(lower(concat_ws(' ', nullif(trim(p.english_name), ''),
                            nullif(trim(p.korean_name), ''), p.category)), lower(p_input)) > 0)
  ), ranked as (
    select scoped.*,
      coalesce(case when p_sort = 'biggestDrop' then
        case when previous = 0 and price > 0 then 'Infinity'::float8
             when previous = 0 and price < 0 then '-Infinity'::float8
             when previous = 0 then 0
             else ((price - previous) / nullif(previous, 0)) * 100 end
        else price end, '1.7976931348623157e308'::float8) as sort_value
    from scoped
    where p_category = 'All' or category = p_category
  ), window_rows as materialized (
    select * from ranked
    where p_after is null or
      (store_rank, sort_value, display_name collate "en-US-x-icu", id) >
      ((p_after->>'store')::integer, (p_after->>'value')::float8,
       (p_after->>'name') collate "en-US-x-icu", (p_after->>'id')::uuid)
    order by store_rank, sort_value, display_name collate "en-US-x-icu", id
    limit greatest(1, least(coalesce(p_limit, 6), 100)) + 1
  ), page as (
    select *, row_number() over (order by store_rank, sort_value, display_name collate "en-US-x-icu", id) as pos
    from window_rows
  ), result as (
    select * from page where pos <= greatest(1, least(coalesce(p_limit, 6), 100))
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'english_name', english_name, 'korean_name', korean_name,
      'unit', unit, 'thumbnail_url', thumbnail_url, 'category', category,
      'sale', sale, 'preferred', preferred
    ) order by pos) from result), '[]'::jsonb),
    'next', case when (select count(*) from window_rows) > (select count(*) from result)
      then (select jsonb_build_object('store', store_rank, 'value', sort_value::text,
              'name', display_name, 'id', id) from result order by pos desc limit 1) end,
    'total', (select count(*) from scoped where p_category = 'All' or category = p_category),
    'categories', (select coalesce(jsonb_agg(distinct category) filter (where category <> ''), '[]'::jsonb) from scoped)
  );
$$;
revoke all on function public.list_home_catalog_page(boolean, uuid[], boolean, text, text, text, text, jsonb, integer) from public;
grant execute on function public.list_home_catalog_page(boolean, uuid[], boolean, text, text, text, text, jsonb, integer) to anon, authenticated;
