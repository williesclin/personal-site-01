-- QuantPath member database. Read saved dates and instrument history without changing any source rows.
begin;

alter table private.portfolio_ai_daily_bars
 add column open_price numeric check (open_price between low and high),
 add column volume bigint check (volume between 0 and 9007199254740991);

-- Preserve the existing rights-gated service-role contract and retain optional candle fields.
create or replace function public.portfolio_ai_history_collect(p_anchor date,p_bars jsonb)
 returns integer language plpgsql security definer set search_path = '' as $$
 declare
  dates date[] := private.portfolio_ai_sessions((now() at time zone 'Asia/Taipei')::date);
  saved integer;
 begin
  if p_anchor is null or p_anchor is distinct from dates[1] or jsonb_typeof(p_bars) is distinct from 'array'
   or jsonb_array_length(p_bars)>1000 then raise invalid_parameter_value; end if;
  with validated as (
   select x.symbol,x.session_date,x.low,x.high,x.close,
    case when x."open" between x.low and x.high then x."open" end as open_price,
    case when x.volume between 0 and 9007199254740991 and x.volume=trunc(x.volume) then x.volume::bigint end as volume
   from jsonb_to_recordset(p_bars) x(symbol text,session_date date,low numeric,high numeric,close numeric,"open" numeric,volume numeric)
   where x.symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$' and x.session_date=any(dates)
    and x.low>0 and x.low<=x.close and x.close<=x.high and x.high<1000000000
  )
  insert into private.portfolio_ai_daily_bars(anchor_session,symbol,session_date,low,high,close,open_price,volume)
  select p_anchor,symbol,session_date,min(low),min(high),min(close),min(open_price),min(volume)
  from validated group by symbol,session_date
  having count(distinct (low,high,close,open_price,volume))=1
  on conflict (anchor_session,symbol,session_date) do nothing;
  get diagnostics saved = row_count;
  return saved;
 end;
$$;

create function public.portfolio_month_timeline(p_month date)
 returns jsonb language plpgsql stable security invoker set search_path = '' as $$
 declare
  viewer uuid := auth.uid();
  today date := (now() at time zone 'Asia/Taipei')::date;
  result jsonb;
 begin
  if viewer is null or not private.verified_member() or not private.has_portfolio_research_access() then
   raise insufficient_privilege;
  end if;
  if p_month is null or extract(day from p_month) <> 1 or p_month not between date '2000-01-01' and today then
   raise invalid_parameter_value;
  end if;
  with in_month as (
   select r.day from private.portfolio_daily_runs r where r.user_id=viewer
    and r.day>=p_month and r.day<(p_month+interval '1 month')::date and r.day<=today
   union
   select e.execution_date from private.portfolio_daily_events e where e.user_id=viewer and e.action in ('buy','sell')
    and e.execution_date>=p_month and e.execution_date<(p_month+interval '1 month')::date and e.execution_date<=today
  ), saved_days as (
   select d.day, (r.day is not null) as "hasSnapshot", coalesce(f.session_date,b.session_date) as "marketSession", coalesce(f.summary,b.summary) as summary,
    coalesce(jsonb_array_length(coalesce(f.research,b.research)),0) as research,
    (select count(*) from jsonb_array_elements(coalesce(f.research,b.research)) item
      where jsonb_typeof(item->'price'->'close')='number') as priced,
    (select count(*) from private.portfolio_daily_positions p where p.user_id=viewer and p.day=d.day) as positions,
    (select count(*) from private.portfolio_daily_events e where e.user_id=viewer and e.day=d.day and e.action in ('watch','skip')) as decisions,
    (select count(*) from private.portfolio_daily_events e where e.user_id=viewer and e.execution_date=d.day
      and e.action in ('buy','sell')) as trades
   from in_month d
   left join private.portfolio_daily_runs r on r.user_id=viewer and r.day=d.day
   left join private.portfolio_daily_focus f on f.user_id=viewer and f.day=d.day and f.published_at is not null
   left join private.portfolio_daily_briefs b on b.user_id=viewer and b.day=d.day
  )
  select jsonb_build_object('month',to_char(p_month,'YYYY-MM'),
   'days',coalesce(jsonb_agg(to_jsonb(d) order by d.day desc),'[]'::jsonb)) into result from saved_days d;
  return result;
 end;
$$;

-- Shared split-adjusted samples are collected under the existing commercial storage gate.
-- Keep raw table permissions private, and expose only a bounded time series to eligible members.
create function private.member_portfolio_chart_bars(p_symbol text,p_from date,p_through date)
 returns jsonb language sql stable security definer set search_path = '' as $$
 with eligible as materialized (
  select private.portfolio_us_session(p_through) as last_session
  where auth.uid() is not null and private.verified_member() and private.has_portfolio_research_access()
   and p_symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
   and p_through between date '2000-01-01' and (now() at time zone 'Asia/Taipei')::date
   and p_from between p_through - 366 and p_through
 ), samples as (
  select distinct on (b.session_date) b.session_date as date,b.open_price as "open",b.high,b.low,b.close,b.volume
  from private.portfolio_ai_daily_bars b cross join eligible e
  where b.symbol=p_symbol and b.session_date between p_from and e.last_session
   and b.anchor_session<=e.last_session
   and b.received_at<((p_through+1)::timestamp at time zone 'Asia/Taipei')
  order by b.session_date,b.anchor_session desc,b.received_at desc
 )
 select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(s)) order by s.date),'[]'::jsonb) from samples s
$$;

create function public.portfolio_instrument_timeline(p_market text,p_symbol text,p_period text,p_through date)
 returns jsonb language plpgsql stable security invoker set search_path = '' as $$
 declare
  viewer uuid := auth.uid();
  today date := (now() at time zone 'Asia/Taipei')::date;
  cutoff timestamptz := (p_through+1)::timestamp at time zone 'Asia/Taipei';
  last_session date := case when p_market='US' then private.portfolio_us_session(p_through) end;
  first_day date;
  bars jsonb;
  result jsonb;
 begin
  if viewer is null or not private.verified_member() or not private.has_portfolio_research_access() then
   raise insufficient_privilege;
  end if;
  if coalesce(p_market,'') not in ('US','TW') or coalesce(p_symbol,'') !~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
   or coalesce(p_period,'') not in ('1M','3M','6M','1Y') or p_through is null
   or p_through not between date '2000-01-01' and today then
   raise invalid_parameter_value;
  end if;
  first_day := (p_through - case p_period when '1M' then interval '1 month' when '3M' then interval '3 months'
   when '6M' then interval '6 months' else interval '1 year' end)::date;
  bars := case when p_market='US' then private.member_portfolio_chart_bars(p_symbol,first_day,p_through) else '[]'::jsonb end;
  with report_samples as (
   select r.session_date::text as market_date,k.price->'close' as amount,f.published_at as saved_at,1 as priority
   from private.portfolio_daily_focus f cross join lateral jsonb_to_recordset(f.research) k(symbol text,price jsonb)
   cross join lateral (select coalesce(k.price->>'session_date',f.session_date::text) as session_date) r
   where p_market='US' and f.user_id=viewer and f.day between first_day and p_through
    and f.published_at<cutoff and k.symbol=p_symbol
   union all
   select coalesce(k.price->>'session_date',b.session_date::text),k.price->'close',b.created_at,2
   from private.portfolio_daily_briefs b cross join lateral jsonb_to_recordset(b.research) k(symbol text,price jsonb)
   where p_market='US' and b.user_id=viewer and b.day between first_day and p_through
    and b.created_at<cutoff and k.symbol=p_symbol
   union all
   select p.session_date::text,p.price->'close',p.recorded_at,3
   from private.portfolio_chatgpt_ai_research p
   where p_market='US' and p.user_id=viewer and p.day between first_day and p_through
    and p.recorded_at<cutoff and p.symbol=p_symbol
   union all
   select p.price_date::text,to_jsonb(p.reference_price),r.captured_at,4
   from private.portfolio_daily_positions p join private.portfolio_daily_runs r on (r.user_id,r.day)=(p.user_id,p.day)
   where p_market='US' and p.user_id=viewer and p.day between first_day and p_through
    and r.captured_at<cutoff and p.symbol=p_symbol and p.reference_price is not null
   union all
   select p.price_date::text,to_jsonb(p.reference_price),now(),5
   from private.portfolio_positions p
   where p_through=today and p.user_id=viewer and p.symbol=p_symbol and p.market=p_market and p.reference_price is not null
  ), numeric_samples as (
   select r.market_date,case when jsonb_typeof(r.amount)='number' then r.amount::numeric end as close,r.saved_at,r.priority
   from report_samples r where r.market_date ~ '^\d{4}-\d{2}-\d{2}$'
    and r.market_date between first_day::text and coalesce(last_session,p_through)::text
    and jsonb_typeof(r.amount)='number'
  ), references_by_date as (
   select distinct on (p.market_date) p.market_date as date,p.close from numeric_samples p where p.close>0
   order by p.market_date,p.priority,p.saved_at desc,p.close desc
  ), fills as (
   select v.execution_date as date,v.action as side,v.execution_price as price,v.execution_quantity as quantity
   from private.portfolio_daily_events v
   where p_market='US' and v.user_id=viewer and v.symbol=p_symbol and v.action in ('buy','sell')
    and v.recorded_at<cutoff and v.day<=p_through and v.execution_date between first_day and p_through
   order by v.execution_date,v.recorded_at,v.event_id
  ), sessions as (
   select first_day+n as date from generate_series(0,last_session-first_day) n
   where private.portfolio_us_session(first_day+n+1)=first_day+n
  )
  select jsonb_build_object('bars',bars,
   'references',coalesce((select jsonb_agg(to_jsonb(p) order by p.date) from references_by_date p),'[]'::jsonb),
   'trades',coalesce((select jsonb_agg(to_jsonb(v) order by v.date) from fills v),'[]'::jsonb),
   'currency',case p_market when 'US' then 'USD' else 'TWD' end,
   'through',p_through,'from',first_day,
   'sessions',coalesce((select jsonb_agg(s.date order by s.date) from sessions s),'[]'::jsonb),
   'priceBasis',case when jsonb_array_length(bars)>0 then 'split-adjusted' else 'reference' end) into result;
  return result;
 end;
$$;

revoke all on function private.member_portfolio_chart_bars(text,date,date),public.portfolio_month_timeline(date),
 public.portfolio_instrument_timeline(text,text,text,date) from public,anon,authenticated;
grant execute on function private.member_portfolio_chart_bars(text,date,date),public.portfolio_month_timeline(date),
 public.portfolio_instrument_timeline(text,text,text,date) to authenticated;

-- Keep direct archive dates reachable after the recent list fills.
create or replace function public.portfolio_daily_history(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with days as materialized (
  select r.day, r.captured_at, r.origin,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)) as positions,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)
     and p.state not in ('missing-price','stale-price')) as priced,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)
     and p.state in ('buy-threshold','sell-threshold','within-range')) as checked,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)
     and p.state in ('buy-threshold','sell-threshold')) as hits,
   (select count(*) from private.portfolio_daily_events e where (e.user_id,e.day) = (r.user_id,r.day)) as events,
   coalesce(
    (select jsonb_array_length(f.research) from private.portfolio_daily_focus f
     where (f.user_id,f.day)=(r.user_id,r.day) and f.published_at is not null),
    (select jsonb_array_length(b.research) from private.portfolio_daily_briefs b where (b.user_id,b.day)=(r.user_id,r.day))
   ) as researched
  from private.portfolio_daily_runs r where r.user_id=(select auth.uid())
  order by (r.day is not distinct from p_day) desc,r.day desc
  limit 30 + case when p_day is null then 0 else 1 end
 ), chosen as (
  select day from days where day = coalesce(p_day, (select max(day) from days))
 ), positions as (
  select to_jsonb(p) - 'user_id' as item, p.symbol, p.account, p.state, p.reference_price, p.price_date,
   prior.reference_price as earlier_reference, prior.price_date as earlier_date
  from private.portfolio_daily_positions p cross join chosen c
  left join lateral (
   select q.reference_price, q.price_date from private.portfolio_daily_positions q
   where (q.user_id,q.account,q.symbol) = (p.user_id,p.account,p.symbol) and q.day < p.day
    and q.price_date < p.price_date and q.state not in ('missing-price','stale-price')
   order by q.price_date desc, q.day desc limit 1
  ) prior on p.state not in ('missing-price','stale-price')
  where p.user_id = (select auth.uid()) and p.day = c.day
 )
 select jsonb_build_object(
  'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day desc) from days d), '[]'::jsonb),
  'day', (select day from chosen),
  'positions', coalesce((select jsonb_agg(
    p.item || jsonb_build_object('earlier_reference', p.earlier_reference, 'earlier_date', p.earlier_date)
    order by case p.state when 'sell-threshold' then 0 when 'buy-threshold' then 1 else 2 end, p.symbol, p.account
   ) from positions p), '[]'::jsonb),
  'brief', (select to_jsonb(b) - 'user_id' from private.portfolio_daily_briefs b where b.user_id = (select auth.uid()) and b.day = (select day from chosen)),
  'events', coalesce((select jsonb_agg(to_jsonb(e) - 'user_id' order by e.recorded_at desc, e.event_id)
   from private.portfolio_daily_events e where e.user_id = (select auth.uid()) and e.day = (select day from chosen)), '[]'::jsonb)
 );
$$;

commit;
