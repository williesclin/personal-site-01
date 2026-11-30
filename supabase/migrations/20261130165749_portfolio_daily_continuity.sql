begin;

-- Keep the last saved observation for each symbol while a new session is being researched.
create or replace function private.member_portfolio_chatgpt_prices(p_day date)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by t.symbol),'[]'::jsonb) from (
  select distinct on (r.symbol) r.symbol,r.price,r.sources,r.recorded_at
  from private.portfolio_chatgpt_ai_research r
  where r.user_id=(select auth.uid()) and r.day<=p_day
   and r.session_date<=private.portfolio_us_session(p_day)
  order by r.symbol,r.session_date desc,r.day desc
 ) t
$$;

create or replace function public.portfolio_daily_board(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with member as materialized (
  select (select auth.uid()) as uid,(now() at time zone 'Asia/Taipei')::date as today
  where private.verified_member() and private.has_portfolio_research_access()
 ), history as materialized (
  select m.*,public.portfolio_daily_history(p_day) as journal from member m
 ), previous as (
  select f.day,f.session_date,f.summary,f.research from history h join private.portfolio_daily_focus f on f.user_id=h.uid
  where p_day is null and f.day<h.today and f.published_at is not null
  order by f.day desc limit 1
 ), reference_prices as (
  select distinct on (r->>'symbol') r->>'symbol' as symbol,r->'price' as price
  from history h join private.portfolio_daily_focus f on f.user_id=h.uid
  cross join lateral jsonb_array_elements(f.research) r
  where p_day is null and f.day<=h.today and f.published_at is not null
   and jsonb_typeof(r->'price'->'close')='number'
   and r->'price'->>'session_date'<=private.portfolio_us_session(h.today)::text
  order by r->>'symbol',r->'price'->>'session_date' desc,f.day desc
 )
 select journal || jsonb_build_object(
  'focus',(select to_jsonb(f)-'user_id' from private.portfolio_daily_focus f
    where f.user_id=h.uid and f.day=(journal->>'day')::date),
  'sectors',(select jsonb_agg(to_jsonb(b) order by b.ordinal) from private.portfolio_sector_benchmarks() b),
  'watch',coalesce((select r.payload->'watchlist' from public.research_state r where r.user_id=h.uid),'[]'::jsonb),
  'expected_session',private.portfolio_us_session(coalesce(p_day,h.today)),
  'daily_evidence',private.member_portfolio_daily_evidence(coalesce(p_day,h.today)),
  'ai_history',case when p_day is null then private.member_portfolio_ai_history() end,
  'ai_chatgpt_prices',case when p_day is null then private.member_portfolio_chatgpt_prices(h.today) end,
  'previous_focus',(select to_jsonb(p) from previous p),
  'research_references',coalesce((select jsonb_agg(to_jsonb(r) order by r.symbol) from reference_prices r),'[]'::jsonb)
 ) from history h;
$$;

commit;
