begin;

alter table private.portfolio_valuation_reports add column attempts smallint not null default 1 check (attempts between 1 and 4),
 add column last_attempt_at timestamptz;
update private.portfolio_valuation_reports set last_attempt_at=saved_at;
alter table private.portfolio_valuation_reports alter column last_attempt_at set default clock_timestamp(),
 alter column last_attempt_at set not null;

create function private.portfolio_quote_for_session(report jsonb,us_session date)
 returns boolean language sql immutable set search_path = '' as $$
 select coalesce(report#>>'{quote,sessionDate}'=case when report->>'market'='TW'
  then report->>'marketSession' else us_session::text end,false);
$$;
revoke all on function private.portfolio_quote_for_session(jsonb,date) from public,anon,authenticated,service_role;

create or replace function private.valid_portfolio_valuation(item jsonb,p_day date)
 returns boolean language plpgsql immutable set search_path = '' as $$
 declare key text;
  level numeric;
  close_price numeric;
  expected_signal text := 'pending';
  stageshape jsonb := item->'levels';
  scenario jsonb := item->'scenarios';
  market_session text := item->>'marketSession';
  nav numeric;
  premium numeric;
  quote jsonb := item->'quote';
 begin
  if jsonb_typeof(item) is distinct from 'object' or octet_length(item::text)>24000
   or item->>'schemaVersion' is distinct from '1' or item->>'asOf' is distinct from p_day::text
   or coalesce(item->>'market','') not in ('US','TW') or coalesce(item->>'symbol','') !~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
   or item->>'currency' is distinct from (case when item->>'market'='TW' then 'TWD' else 'USD' end)
   or coalesce(item->>'status','') not in ('ready','insufficient')
   or coalesce(length(btrim(item->>'method')),0) not between 1 and 100
   or jsonb_typeof(item->'evidence') is distinct from 'array'
   or jsonb_typeof(item->'forecast') is distinct from 'array'
   or jsonb_typeof(item->'inputs') is distinct from 'array'
   or jsonb_typeof(item->'missing') is distinct from 'array'
   or jsonb_typeof(item->'missingDetails') is distinct from 'array'
   or coalesce(item->>'signal','') not in ('pending','trim','deepBuy','add','firstBuy','wait')
   or coalesce(length(btrim(item#>>'{summary,en}')),0) not between 1 and 1500
   or coalesce(length(btrim(item#>>'{summary,zh}')),0) not between 1 and 1500
   or coalesce(length(btrim(item#>>'{invalidation,en}')),0) not between 1 and 1200
   or coalesce(length(btrim(item#>>'{invalidation,zh}')),0) not between 1 and 1200 then return false;
  end if;
  if jsonb_array_length(item->'evidence')>14 or jsonb_array_length(item->'inputs')>20 or jsonb_array_length(item->'forecast')>3
   or jsonb_array_length(item->'missingDetails')>20 or exists (
    select 1 from jsonb_array_elements(item->'missingDetails') gap
    where jsonb_typeof(gap->'en') is distinct from 'string' or jsonb_typeof(gap->'zh') is distinct from 'string'
   )
   or exists (select 1 from jsonb_array_elements(item->'inputs') input
    where jsonb_typeof(input->'value') is distinct from 'number'
     or coalesce(input->>'url','') !~ '^https://[a-zA-Z0-9.-]+([/?][^[:space:]]*)?$'
     or coalesce(length(btrim(input#>>'{label,en}')),0) not between 1 and 200
     or coalesce(length(btrim(input#>>'{label,zh}')),0) not between 1 and 200)
   or exists (select 1 from jsonb_array_elements(item->'forecast') annual
    where jsonb_typeof(annual->'year') is distinct from 'number'
     or exists (select 1 from unnest(array['bear','base','bull']) scenario_key
      where jsonb_typeof(annual->scenario_key) is distinct from 'number'))
   or exists (select 1 from jsonb_array_elements(item->'evidence') link
    where coalesce(link->>'kind','') not in ('market','filing','issuer','news')
     or coalesce(length(btrim(link->>'title')),0) not between 1 and 160
     or coalesce(link->>'url','') !~ '^https://[a-zA-Z0-9.-]+([/?][^[:space:]]*)?$'
     or length(link->>'url')>1200 or coalesce(link->>'date','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
     or (link->>'date')::date>p_day) then return false;
  end if;
  if market_session is not null and (
   market_session !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' or market_session::date not between p_day-14 and p_day
   or (item->>'market'='TW' and extract(isodow from market_session::date) not between 1 and 5)
  ) then return false; end if;
  if quote is not null and quote <> 'null'::jsonb then
   if jsonb_typeof(quote) is distinct from 'object' or jsonb_typeof(quote->'price') is distinct from 'number'
    or (quote->>'price')::numeric not between .000001 and 999999999
    or coalesce(quote->>'sessionDate','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    or (quote->>'sessionDate')::date not between p_day-14 and p_day
    or (item->>'market'='US' and (quote->>'sessionDate')::date is distinct from private.portfolio_us_session(p_day))
    or not exists (select 1 from jsonb_array_elements(item->'evidence') link
     where link->>'kind'='market' and link->>'date'=quote->>'sessionDate')
    or (item->>'market'='TW' and (
     quote->>'sessionDate' is distinct from market_session or not exists (
      select 1 from jsonb_array_elements(item->'evidence') link where link->>'kind'='market'
       and link->>'date'=market_session and link->>'url'='https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL'
     )
    )) then return false;
   end if;
   close_price := (quote->>'price')::numeric;
  end if;
  if item->>'status'='insufficient' then
   return coalesce(stageshape,'null'::jsonb)='null'::jsonb and coalesce(scenario,'null'::jsonb)='null'::jsonb
    and jsonb_array_length(item->'missing')>0 and item->>'signal'='pending';
  end if;
  if item->>'market'='TW' then
   if item->>'method' is distinct from 'tw-etf-nav-reference' or item->>'symbol' not in ('0050','006208')
    or close_price is null or coalesce(stageshape,'null'::jsonb)<>'null'::jsonb or coalesce(scenario,'null'::jsonb)<>'null'::jsonb
    or item->>'signal'<>'pending' or jsonb_array_length(item->'forecast')<>0 or jsonb_array_length(item->'missing')<>0
    or not exists (select 1 from jsonb_array_elements(item->'evidence') link where link->>'kind'='issuer'
     and link->>'date'=market_session and link->>'url'='https://www.sitca.org.tw/MemberK0000/F/03/nav.csv') then return false;
   end if;
   select max((i->>'value')::numeric) filter (where i->>'key'='nav'),
    max((i->>'value')::numeric) filter (where i->>'key'='premiumDiscount') into nav,premium
   from jsonb_array_elements(item->'inputs') i where i->>'date'=market_session
    and i->>'url'='https://www.sitca.org.tw/MemberK0000/F/03/nav.csv';
   return coalesce(nav between .000001 and 999999999 and premium=round(premium,2)
    and abs(premium-(close_price/nullif(nav,0)-1)*100)<=.00500001,false);
  end if;
  if jsonb_array_length(item->'evidence')=0 then return false; end if;
  foreach key in array array['firstBuy','add','deepBuy','trim','trimUpper','reentry'] loop
   if jsonb_typeof(stageshape->key) is distinct from 'number' then return false; end if;
   level := (stageshape->>key)::numeric;
   if level not between .000001 and 999999999 then return false; end if;
  end loop;
  foreach key in array array['bear','base','bull'] loop
   if jsonb_typeof(scenario->key) is distinct from 'number' or (scenario->>key)::numeric not between .000001 and 999999999 then return false; end if;
  end loop;
  if close_price is not null then
   expected_signal := case
    when close_price >= (stageshape->>'trim')::numeric then 'trim'
    when close_price <= (stageshape->>'deepBuy')::numeric then 'deepBuy'
    when close_price <= (stageshape->>'add')::numeric then 'add'
    when close_price <= (stageshape->>'firstBuy')::numeric then 'firstBuy'
    else 'wait'
   end;
  end if;
  return item->>'signal'=expected_signal
   and (stageshape->>'deepBuy')::numeric <= (stageshape->>'add')::numeric
   and (stageshape->>'add')::numeric <= (stageshape->>'firstBuy')::numeric and (stageshape->>'firstBuy')::numeric < (stageshape->>'trim')::numeric
   and (stageshape->>'trim')::numeric <= (stageshape->>'trimUpper')::numeric
   and (stageshape->>'reentry')::numeric < (stageshape->>'trim')::numeric
   and (scenario->>'bear')::numeric <= (scenario->>'base')::numeric and (scenario->>'base')::numeric <= (scenario->>'bull')::numeric;
 exception when data_exception then return false;
 end;
$$;

create or replace function public.portfolio_valuation_scope(p_catalogue jsonb)
 returns jsonb language sql stable security definer set search_path = '' as $$
 with t as (select (now() at time zone 'Asia/Taipei')::date as day),
 clock as (select day,w.start_at as cutoff,w.deadline_at from t
  cross join lateral private.portfolio_valuation_window(t.day) w),
 catalogue as (
  select x.market,x.symbol from jsonb_to_recordset(p_catalogue) x(market text,symbol text) limit 220
 ), eligible as materialized (
  select * from catalogue union select a.* from t cross join lateral private.portfolio_valuation_coverage(t.day) a
 ), active_holdings as materialized (
  select distinct p.market,p.symbol from private.portfolio_positions p
  join public.memberships m on m.user_id=p.user_id join auth.users u on u.id=m.user_id
  where p.quantity>0 and u.email_confirmed_at is not null and m.plan in ('research','pro')
   and m.status in ('active','canceling') and m.period_start<=now() and now()<m.period_end
 ), listings as materialized (
  select e.market,e.symbol,case when e.market='TW' and e.symbol in ('0050','006208') then 0
   when h.symbol is not null then 1 else 2 end as priority
  from eligible e left join active_holdings h using(market,symbol)
  where e.market in ('US','TW') and e.symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
 ), sessions as (
  select distinct private.portfolio_us_session(t.day-n) as session from t,generate_series(0,35) n
  where private.portfolio_us_session(t.day-n) is not null order by session desc limit 20
 ), latest_prices as (
  select distinct on (d.symbol) d.symbol,d.session_date,d.close from private.portfolio_market_closes d join listings l using(symbol)
  cross join clock c where l.market='US' and d.market='US' and d.session_date=private.portfolio_us_session(c.day) and d.received_at<c.cutoff
  order by d.symbol,d.received_at desc
 )
 select jsonb_build_object('day',c.day,'cutoff_at',c.cutoff,'deadline_at',c.deadline_at,'session',private.portfolio_us_session(c.day),
  'sessions',coalesce((select jsonb_agg(session order by session desc) from sessions),'[]'::jsonb),
  'listings',coalesce((select jsonb_agg(to_jsonb(l) order by l.priority,l.market,l.symbol) from listings l),'[]'::jsonb),
  'quotes',coalesce((select jsonb_agg(to_jsonb(p)) from latest_prices p),'[]'::jsonb),
  'sources',coalesce((select jsonb_object_agg(l.market||':'||l.symbol,s.items)
   from listings l cross join lateral (
    select jsonb_agg(jsonb_build_object('kind','filing','title',left(e.event#>>'{titles,en}',160),'url',e.event->>'url',
      'date',e.event->>'publishedOn','earnings',e.event#>>'{titles,en}' like '%disclosed results of operations%') order by e.published_at desc) as items
    from (select * from private.official_company_news_events e where e.symbols @> array[l.symbol]
     and e.published_at<=least(now(),c.cutoff) and e.published_at>=c.cutoff-interval '90 days'
     order by e.published_at desc limit 12) e
   ) s where s.items is not null),'{}'::jsonb)) from clock c
$$;

create or replace function public.portfolio_valuation_collect(p_day date,p_rows jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare ready_count integer; active_count integer; gap_count integer; written integer;
  cutoff_at timestamptz; deadline_at timestamptz; saved_at_latest timestamptz;
  expected_session date := private.portfolio_us_session(p_day);
 begin
  if p_day is distinct from (now() at time zone 'Asia/Taipei')::date
   or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000
   or exists (select 1 from jsonb_array_elements(p_rows) item where not private.valid_portfolio_valuation(item,p_day))
   or (select count(distinct (item->>'market',item->>'symbol')) from jsonb_array_elements(p_rows) item)<>jsonb_array_length(p_rows) then
   raise invalid_parameter_value;
  end if;
  select w.start_at,w.deadline_at into cutoff_at,deadline_at from private.portfolio_valuation_window(p_day) w;
  perform pg_advisory_xact_lock(hashtextextended('quantpath.valuation:'||p_day::text,0));
  update private.portfolio_valuation_reports r set attempts=least(r.attempts+1,4),last_attempt_at=clock_timestamp()
   from jsonb_array_elements(p_rows) requested
   where r.day=p_day and r.market=requested->>'market' and r.symbol=requested->>'symbol'
    and r.last_attempt_at<=clock_timestamp()-interval '3 minutes';
  insert into private.portfolio_valuation_reports as records(day,market,symbol,report)
   select p_day,item->>'market',item->>'symbol',item from jsonb_array_elements(p_rows) item
  on conflict (day,market,symbol) do update set report=excluded.report,saved_at=clock_timestamp()
   where (
    (records.report->>'status'='insufficient' and excluded.report->>'status'='ready')
    or (records.report->>'status'=excluded.report->>'status' and records.report->>'quote' is null and excluded.report->>'quote' is not null)
   ) and (
    not (records.report->'missing' ? 'new-results')
    or (excluded.report->'missing' ? 'new-results')
    or (coalesce(private.portfolio_verified_sec_earnings_date(records.report,cutoff_at),'')<=coalesce(excluded.report->>'filingDate','')
     and not exists (
     select 1 from private.official_company_news_events news
     where news.symbols @> array[records.symbol] and news.published_at<=cutoff_at
      and news.published_at>=cutoff_at-interval '90 days'
      and news.event#>>'{titles,en}' like '%disclosed results of operations%'
      and news.event->>'publishedOn'>coalesce(excluded.report->>'filingDate','')
    ))
   ) or (
    records.report->>'status'='ready' and excluded.report->>'status'='insufficient'
    and (excluded.report->'missing' ? 'new-results')
    and (private.portfolio_verified_sec_earnings_date(excluded.report,cutoff_at)>records.report->>'filingDate' or exists (
     select 1 from jsonb_array_elements(excluded.report->'evidence') source
     join private.official_company_news_events news on news.event->>'url'=source->>'url'
     where source->>'kind'='filing' and news.symbols @> array[records.symbol]
      and news.published_at<=cutoff_at and news.published_at>=cutoff_at-interval '90 days'
      and news.event#>>'{titles,en}' like '%disclosed results of operations%'
      and news.event->>'publishedOn'>records.report->>'filingDate'
    ))
   ) or (
    records.market='TW' and excluded.report->>'marketSession'>coalesce(records.report->>'marketSession','')
    and (excluded.report->'quote')<>'null'::jsonb
   ) or (
    records.market='TW' and records.report->>'status'='insufficient' and excluded.report->>'status'='insufficient'
    and records.report->'quote'='null'::jsonb and excluded.report->'inputs'<>'[]'::jsonb
    and records.report->'inputs'='[]'::jsonb
   ) or (
    records.market='US' and records.report->>'status'='ready' and records.report#>>'{quote,sessionDate}'=expected_session::text
    and (
     ((excluded.report->'missing' ? 'close-conflict') and excluded.report->>'quote' is null)
     or ((excluded.report->'missing' ? 'fund-price-basis') and excluded.report->>'method'='fund-market-range'
      and excluded.report#>>'{quote,sessionDate}'=expected_session::text)
    )
   );
  get diagnostics written = row_count;
  select count(*) filter (where r.report->>'status'='ready'),
   count(*) filter (where private.portfolio_quote_for_session(r.report,expected_session)),
   count(*) filter (where r.report->>'status'='insufficient'),max(r.saved_at)
    into ready_count,active_count,gap_count,saved_at_latest
   from private.portfolio_valuation_reports r join jsonb_array_elements(p_rows) requested
    on r.market=requested->>'market' and r.symbol=requested->>'symbol' where r.day=p_day;
  return jsonb_build_object('day',p_day,'session',expected_session,'saved',written,
   'ready',ready_count,'withCurrentQuotes',active_count,'insufficient',gap_count,
   'savedAt',saved_at_latest,'deadlineAt',deadline_at,'onTime',saved_at_latest<=deadline_at);
 end;
$$;

create or replace function collector_internal.valuation_rows(p_day date,p_listings jsonb)
 returns jsonb language plpgsql stable security definer set search_path = '' as $$
 declare
  expected_session date;
  deadline timestamptz;
  summary jsonb;
 begin
  if p_day is distinct from (now() at time zone 'Asia/Taipei')::date
   or jsonb_typeof(p_listings) is distinct from 'array'
   or jsonb_array_length(p_listings) not between 1 and 1000 then
   raise invalid_parameter_value;
  end if;
  if exists (select 1 from jsonb_to_recordset(p_listings) as l(market text,symbol text)
    where coalesce(l.market,'') not in ('TW','US') or coalesce(l.symbol,'') !~ '^[A-Z0-9][A-Z0-9.-]{0,11}$')
   or (select count(distinct (l.market,l.symbol)) from jsonb_to_recordset(p_listings) as l(market text,symbol text))
    <>jsonb_array_length(p_listings) then
   raise invalid_parameter_value;
  end if;
  expected_session:=private.portfolio_us_session(p_day);
  select w.deadline_at into deadline from private.portfolio_valuation_window(p_day) w;
  with slots as (
   select l.market,l.symbol,r.report,r.saved_at,r.attempts,r.last_attempt_at,
    private.portfolio_quote_for_session(r.report,expected_session) as current_quote,
    r.report->>'status'='ready' as ready
   from jsonb_to_recordset(p_listings) as l(market text,symbol text)
   left join private.portfolio_valuation_reports r on r.day=p_day and r.market=l.market and r.symbol=l.symbol
  ), checked as (
   select s.*,s.ready and s.current_quote as usable,
    coalesce(s.report->'missing','[]'::jsonb) as reasons from slots s
  )
  select jsonb_build_object('day',p_day,'session',expected_session,'stored',count(r.report),
   'ready',count(*) filter (where r.ready),'withCurrentQuotes',count(*) filter (where r.current_quote),
   'usable',count(*) filter (where r.usable),'onTime',count(*) filter (where r.saved_at<=deadline),
   'usableOnTime',count(*) filter (where r.usable and r.saved_at<=deadline),
   'insufficient',count(*) filter (where r.report->>'status'='insufficient'),
   'missingListings',coalesce(jsonb_agg(jsonb_build_object('market',r.market,'symbol',r.symbol) order by r.market,r.symbol)
    filter (where r.report is null),'[]'::jsonb),
   'retryListings',coalesce(jsonb_agg(jsonb_build_object('market',r.market,'symbol',r.symbol,
    'attempts',r.attempts,'reasons',r.reasons) order by r.market,r.symbol)
    filter (where not r.usable and r.attempts<4 and r.last_attempt_at<=now()-interval '8 minutes'
     and now()<deadline and r.reasons ?| array['tw-market-session','tw-fund-nav','latest-close','filing-fetch','earnings-source','fund-history','new-results','fund-price-basis','close-conflict']),
    '[]'::jsonb),'savedAt',max(r.saved_at),'deadlineAt',deadline)
  into summary from checked r;
  return summary;
 end;
$$;

create or replace function public.portfolio_daily_valuations(p_day date default null)
 returns jsonb language sql stable security definer set search_path = '' as $$
 with member as materialized (
  select auth.uid() as uid,coalesce(p_day,(now() at time zone 'Asia/Taipei')::date) as day where auth.uid() is not null
   and private.verified_member() and private.has_portfolio_research_access()
 ), shared as (
  select r.day,r.market,r.symbol,r.report,r.saved_at,0 as rank from member m join private.portfolio_valuation_reports r
   on r.day between m.day-case when m.day=(now() at time zone 'Asia/Taipei')::date then 7 else 0 end and m.day
  where exists (select 1 from private.portfolio_valuation_coverage(m.day,m.uid) c where (c.market,c.symbol)=(r.market,r.symbol))
   or exists (select 1 from private.official_company_news_instruments i where i.symbol=r.symbol and i.listing_market=r.market)
   or (r.market='US' and (exists (select 1 from private.portfolio_sector_benchmarks() b where b.symbol=r.symbol)
    or exists (select 1 from (select catalogue from private.portfolio_market_catalogues
     where published_on <= m.day order by published_on desc,saved_at desc,revision desc limit 1) latest
     cross join lateral jsonb_each(latest.catalogue->'candidates') groups
     cross join lateral jsonb_array_elements(groups.value) candidate where candidate->>'symbol'=r.symbol)))
 ), allowed as (
  select * from shared union all
   select r.day,r.market,r.symbol,r.report,r.saved_at,1 as rank from member m join private.portfolio_member_valuations r
    on r.user_id=m.uid and r.day between m.day-case when m.day=(now() at time zone 'Asia/Taipei')::date then 7 else 0 end and m.day
 ), daily_reports as materialized (
  select distinct on (a.market,a.symbol) a.market,a.symbol,a.day,a.report,a.saved_at
  from allowed a join member m on a.day=m.day
  order by a.market,a.symbol,(a.report->>'status'='ready') desc,(jsonb_typeof(a.report->'quote')='object') desc,a.rank desc
 ), reports as (
  select distinct on (market,symbol) day,market,symbol,report from allowed
  order by market,symbol,(report->>'status'='ready') desc,day desc,(jsonb_typeof(report->'quote')='object') desc,rank desc
 )
 select jsonb_build_object('day',m.day,'marketSessions',jsonb_build_object('US',private.portfolio_us_session(m.day),
  'TW',(select max(d.report->>'marketSession') from daily_reports d where d.market='TW'
   and private.portfolio_quote_for_session(d.report,private.portfolio_us_session(m.day)))),
  'run',(select case when count(*)>0 then jsonb_build_object('day',m.day,'savedAt',max(saved_at),
   'listings',count(*),'ready',count(*) filter(where report->>'status'='ready'),
   'insufficient',count(*) filter(where report->>'status'='insufficient'),
   'withCurrentQuotes',count(*) filter(where private.portfolio_quote_for_session(report,private.portfolio_us_session(m.day))),
   'usableOnTime',count(*) filter(where report->>'status'='ready' and saved_at<=w.deadline_at
    and private.portfolio_quote_for_session(report,private.portfolio_us_session(m.day))),
   'deadlineAt',w.deadline_at,'onTime',bool_and(report->>'status'='ready' and saved_at<=w.deadline_at
    and private.portfolio_quote_for_session(report,private.portfolio_us_session(m.day)))) end from daily_reports),
  'listings',coalesce((select jsonb_agg(
   case when d.day>r.day then r.report||jsonb_build_object('latestCheck',jsonb_build_object(
    'day',d.day,'status',d.report->>'status','missingDetails',d.report->'missingDetails','quote',d.report->'quote',
    'marketSession',d.report->'marketSession')) else r.report end
   order by r.market,r.symbol) from reports r left join daily_reports d using(market,symbol)),'[]'::jsonb)) from member m
 cross join lateral private.portfolio_valuation_window(m.day) w
$$;

notify pgrst,'reload schema';
commit;
