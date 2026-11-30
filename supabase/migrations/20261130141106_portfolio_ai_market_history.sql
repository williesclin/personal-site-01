-- Shared, split-adjusted market history for the AI Watch catalogue.
-- Retrieval time and the trading-session anchor are separate from the frozen member journal.
begin;

create table private.portfolio_ai_daily_bars (
 anchor_session date not null,
 symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$'),
 session_date date not null check (session_date <= anchor_session),
 low numeric not null,
 high numeric not null,
 close numeric not null,
 received_at timestamptz not null default clock_timestamp(),
 constraint valid_price_band check (low > 0 and low <= close and close <= high and high < 1000000000),
 primary key (anchor_session,symbol,session_date)
);
alter table private.portfolio_ai_daily_bars enable row level security;
revoke all on private.portfolio_ai_daily_bars from public,anon,authenticated;

create function private.portfolio_ai_sessions(p_day date)
 returns date[] language sql immutable set search_path = '' as $$
 select array(
  select distinct private.portfolio_us_session(p_day - n) as session
  from generate_series(0,30) n
  where private.portfolio_us_session(p_day - n) is not null
  order by session desc limit 10
 )
$$;

-- The collection worker provides the canonical public AI catalogue, not member positions.
create function public.portfolio_ai_history_scope(p_symbols text[])
 returns jsonb language sql stable security definer set search_path = '' as $$
 with calendar as (select private.portfolio_ai_sessions((now() at time zone 'Asia/Taipei')::date) as dates),
 targets as (
  select d.session_date,jsonb_agg(distinct s.symbol order by s.symbol) as symbols
  from calendar c cross join lateral unnest(c.dates) d(session_date) cross join unnest(p_symbols) s(symbol)
  where cardinality(p_symbols) between 1 and 100 and s.symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$'
   and not exists (select 1 from private.portfolio_ai_daily_bars b
    where (b.anchor_session,b.symbol,b.session_date)=(c.dates[1],s.symbol,d.session_date))
  group by d.session_date
 )
 select jsonb_build_object('anchor',dates[1],'targets',coalesce((select jsonb_agg(to_jsonb(t) order by t.session_date desc) from targets t),'[]'::jsonb))
 from calendar
$$;

create function public.portfolio_ai_history_collect(p_anchor date, p_bars jsonb)
 returns integer language plpgsql security definer set search_path = '' as $$
 declare
  dates date[] := private.portfolio_ai_sessions((now() at time zone 'Asia/Taipei')::date);
  saved integer;
 begin
  if p_anchor is null or p_anchor is distinct from dates[1] or jsonb_typeof(p_bars) is distinct from 'array'
   or jsonb_array_length(p_bars) > 1000 then raise invalid_parameter_value; end if;
  insert into private.portfolio_ai_daily_bars(anchor_session,symbol,session_date,low,high,close)
  select p_anchor,x.symbol,x.session_date,min(x.low),min(x.high),min(x.close)
  from jsonb_to_recordset(p_bars) x(symbol text,session_date date,low numeric,high numeric,close numeric)
  where x.symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$' and x.session_date = any(dates)
   and x.low > 0 and x.low <= x.close and x.close <= x.high and x.high < 1000000000
  group by x.symbol,x.session_date
  having count(distinct (x.low,x.high,x.close))=1
  on conflict (anchor_session,symbol,session_date) do nothing;
  get diagnostics saved = row_count;
  return saved;
 end
$$;

create function private.member_portfolio_ai_history()
 returns jsonb language sql stable security definer set search_path = '' as $$
 with member as materialized (
  select auth.uid() as uid where auth.uid() is not null
   and private.verified_member() and private.has_portfolio_research_access()
 ), calendar as materialized (
  select private.portfolio_ai_sessions((now() at time zone 'Asia/Taipei')::date) as dates from member
 ), recent as (
  select b.*,(b.anchor_session=c.dates[1] and b.session_date=any(c.dates[1:5])) as in_price_window,
   row_number() over (partition by b.symbol order by b.session_date desc,b.anchor_session desc) as recency
  from calendar c join private.portfolio_ai_daily_bars b
   on b.anchor_session between c.dates[cardinality(c.dates)] and c.dates[1] and b.session_date=any(c.dates)
 ), coverage as (
  select symbol,max(close) filter (where recency=1) as reference,
   max(session_date) filter (where recency=1) as reference_date,
   count(*) filter (where anchor_session=c.dates[1]) as stored_sessions,
   count(*) filter (where in_price_window) as observation_count,
   max(close) filter (where in_price_window and session_date=c.dates[1]) as window_close,
   max(close) filter (where in_price_window and session_date=c.dates[2]) as previous_close,
   min(low) filter (where in_price_window) as range_low,max(high) filter (where in_price_window) as range_high
  from recent cross join calendar c group by symbol
 )
 select jsonb_build_object('expected_session',dates[1],
  'listings',coalesce((select jsonb_agg(jsonb_build_object(
   'symbol',v.symbol,'reference',jsonb_build_object('value',v.reference,'date',v.reference_date),
   'stored_sessions',v.stored_sessions,'observation_count',v.observation_count,
   'price',case when v.observation_count=5 then jsonb_build_object(
     'session_date',c.dates[1],'start_date',c.dates[5],'observation_count',5,
     'close',v.window_close,'previous_close',v.previous_close,'range_low',v.range_low,'range_high',v.range_high
    ) end) order by v.symbol) from coverage v),'[]'::jsonb))
 from calendar c
$$;

revoke all on function private.portfolio_ai_sessions(date), private.member_portfolio_ai_history(),
 public.portfolio_ai_history_scope(text[]), public.portfolio_ai_history_collect(date,jsonb) from public,anon,authenticated;
grant execute on function private.member_portfolio_ai_history() to authenticated;
grant execute on function public.portfolio_ai_history_scope(text[]), public.portfolio_ai_history_collect(date,jsonb) to service_role;

create or replace function public.portfolio_daily_board(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with history as materialized (select public.portfolio_daily_history(p_day) as journal)
 select journal || jsonb_build_object(
  'focus',(select to_jsonb(f) - 'user_id' from private.portfolio_daily_focus f
    where f.user_id = (select auth.uid()) and f.day = (journal->>'day')::date),
  'sectors',(select jsonb_agg(to_jsonb(b) order by b.ordinal) from private.portfolio_sector_benchmarks() b),
  'watch',coalesce((select r.payload->'watchlist' from public.research_state r
    where r.user_id = (select auth.uid()) and (select private.has_portfolio_research_access())), '[]'::jsonb),
  'daily_evidence',private.member_portfolio_daily_evidence(coalesce(p_day,(now() at time zone 'Asia/Taipei')::date)),
  'ai_history',case when p_day is null then private.member_portfolio_ai_history() end
 ) from history where private.verified_member() and private.has_portfolio_research_access();
$$;

commit;
