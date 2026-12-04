begin;

create function public.read_member_official_news_feed(
 p_listings jsonb, p_from date default null, p_to date default null,
 p_query text default null, p_limit integer default 15, p_offset integer default 0
) returns jsonb language sql stable security definer set search_path = '' as $$
 with filters as (
  select least(greatest(coalesce(p_limit,15),1),30) as page_size,
   least(greatest(coalesce(p_offset,0),0),10000) as page_start,
   nullif(replace(lower(left(btrim(p_query),100)),'臺','台'),'') as keyword
 ), listings as (
  select distinct i.symbol
  from jsonb_array_elements(case when jsonb_typeof(p_listings)='array' then
   case when jsonb_array_length(p_listings)<=512 then p_listings else '[]'::jsonb end
   else '[]'::jsonb end) item
  join private.official_company_news_instruments i
   on i.symbol=item->>'symbol' and i.listing_market=item->>'market'
 ), sources as (
  select s.source_id,s.market,s.symbols
  from private.official_company_news_sources s
  where s.symbols && array(select symbol from listings)
 ), checked as (
  select s.source_id, latest.checked_at, success.checked_at as successful_at,
   latest.status='ok' and latest.checked_at > now()-interval '2 hours' as fresh
  from sources s
  left join lateral (
   select checked_at,status from private.official_company_news_receipts
   where source_id=s.source_id order by scheduled_at desc limit 1
  ) latest on true
  left join lateral (
   select checked_at from private.official_company_news_receipts
   where source_id=s.source_id and status='ok' order by scheduled_at desc limit 1
  ) success on true
 ), events as (
  select e.event || jsonb_build_object('market',s.market) as item,e.published_at,e.event_id
  from private.official_company_news_events e join sources s using(source_id) cross join filters f
  where e.symbols && array(select symbol from listings)
   and (p_from is null or e.event->>'publishedOn'>=to_char(p_from,'YYYY-MM-DD'))
   and (p_to is null or e.event->>'publishedOn'<=to_char(p_to,'YYYY-MM-DD'))
   and (f.keyword is null or position(f.keyword in replace(lower(concat_ws(' ',
    e.event->'titles'->>'en',e.event->'titles'->>'zh',e.event->>'source',e.event->>'kind',array_to_string(e.symbols,' ')
   )),'臺','台'))>0 or exists (
    select 1 from private.official_company_news_instruments i where i.symbol=any(e.symbols)
    and position(f.keyword in replace(lower(concat_ws(' ',i.name,i.aliases)),'臺','台'))>0
   ))
  order by e.published_at desc,e.event_id
  limit (select page_size+1 from filters) offset (select page_start from filters)
 ), visible as (
  select * from events order by published_at desc,event_id limit (select page_size from filters)
 )
 select jsonb_build_object(
  'events',coalesce((select jsonb_agg(item order by published_at desc,event_id) from visible),'[]'::jsonb),
  'status',case when count(source_id)>0 and bool_and(coalesce(fresh,false)) then 'ready'
   when count(successful_at)>0 then 'partial' else 'unavailable' end,
  'checkedAt',max(checked_at), 'lastSuccessfulAt',max(successful_at),
  'coverage',coalesce((select jsonb_agg(symbol order by symbol) from listings
    where exists (select 1 from sources where listings.symbol=any(sources.symbols))),'[]'::jsonb),
  'hasMore',(select count(*) from events)>(select page_size from filters),
  'nextOffset',case when (select count(*) from events)>(select page_size from filters)
   then (select page_start+page_size from filters) end
 ) from checked;
$$;

revoke all on function public.read_member_official_news_feed(jsonb,date,date,text,integer,integer) from public, anon, authenticated;
grant execute on function public.read_member_official_news_feed(jsonb,date,date,text,integer,integer) to authenticated;

commit;
