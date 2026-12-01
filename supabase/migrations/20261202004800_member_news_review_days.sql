-- Apply to the QuantPath member database after portfolio_member_reviews.
begin;

create function public.member_news_review_days(p_listings jsonb)
 returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
 member_id uuid := auth.uid();
begin
 if member_id is null or not private.verified_member() or not private.has_portfolio_research_access() then
  raise insufficient_privilege;
 end if;

 if jsonb_typeof(p_listings) is distinct from 'array' or jsonb_array_length(p_listings) > 1024 then
  raise invalid_parameter_value;
 end if;
 if exists (
  select 1 from jsonb_to_recordset(p_listings) as asset(market text,symbol text)
  where coalesce(asset.market,'') not in ('US','TW')
   or coalesce(asset.symbol,'') !~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
   or asset.symbol ~ '\.(TW|TWO)$'
 ) then
  raise invalid_parameter_value;
 end if;

 return coalesce((
  with requested as materialized (
   select distinct market,symbol from jsonb_to_recordset(p_listings) as asset(market text,symbol text)
  ), reports as (
   select focus.day,entry.value
   from private.portfolio_daily_focus focus cross join lateral jsonb_array_elements(focus.research) entry
   where focus.user_id = member_id and focus.published_at is not null
   union all
   select brief.day,entry.value
   from private.portfolio_daily_briefs brief cross join lateral jsonb_array_elements(brief.research) entry
   where brief.user_id = member_id
  ), latest_report as (
   select asset.market,asset.symbol,max(reports.day) as day from requested asset
   join reports on reports.value->>'symbol' = asset.symbol and asset.market = coalesce(reports.value->>'market',
    case when asset.symbol ~ '^[0-9]{4,6}[A-Z]?$' then 'TW' else 'US' end)
   where coalesce(reports.value->>'action','') <> 'data_gap' and coalesce(reports.value->>'status','') <> 'draft'
    and exists (select 1 from jsonb_array_elements(case when jsonb_typeof(reports.value->'sources') = 'array'
     then reports.value->'sources' else '[]'::jsonb end) source
     where source->>'url' ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+(/[^[:space:]]*)?$')
   group by asset.market,asset.symbol
  ), latest_price_research as (
   select cached.symbol,max(cached.session_date) as day from private.portfolio_chatgpt_ai_research cached
   join requested asset on asset.market = 'US' and cached.symbol = asset.symbol
   where cached.user_id = member_id and jsonb_typeof(cached.price->'close') = 'number'
    and (select count(*) from jsonb_array_elements(case when jsonb_typeof(cached.sources) = 'array'
     then cached.sources else '[]'::jsonb end) source
     where source->>'url' ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+(/[^[:space:]]*)?$') >= 2
   group by cached.symbol
  )
  select jsonb_agg(jsonb_build_object(
   'market',asset.market,'symbol',asset.symbol,
   'saved_review_day',(latest.saved_at at time zone 'Asia/Taipei')::date,
   'daily_research_day',latest_report.day,'saved_price_research_day',latest_price_research.day
  ) order by asset.market,asset.symbol)
  from requested asset
  left join latest_report using (market,symbol)
  left join latest_price_research on asset.market = 'US' and latest_price_research.symbol = asset.symbol
  cross join lateral (
   select max(recent.saved_at) as saved_at
   from (values ('en'::text),('zh-hant'::text)) locales(locale)
   cross join lateral (
    select review.saved_at from private.portfolio_member_reviews review
    where review.user_id = member_id and review.market = asset.market and review.symbol = asset.symbol
     and review.locale = locales.locale
    order by review.saved_at desc,review.review_id desc limit 1
   ) recent
  ) latest
  where latest.saved_at is not null or latest_report.day is not null or latest_price_research.day is not null
 ), '[]'::jsonb);
end;
$$;

revoke all on function public.member_news_review_days(jsonb) from public,anon,authenticated;
grant execute on function public.member_news_review_days(jsonb) to authenticated;

commit;
