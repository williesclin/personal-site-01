begin;

create table private.portfolio_valuation_reports (
 day date not null,
 market text not null check (market in ('US','TW')),
 symbol text not null check (symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'),
 report jsonb not null,
 saved_at timestamptz not null default clock_timestamp(),
 primary key (day,market,symbol)
);
create table private.portfolio_member_valuations (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 market text not null check (market in ('US','TW')),
 symbol text not null check (symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'),
 report jsonb not null,
 saved_at timestamptz not null default clock_timestamp(),
 primary key (user_id,day,market,symbol)
);
alter table private.portfolio_valuation_reports enable row level security;
alter table private.portfolio_member_valuations enable row level security;
revoke all on private.portfolio_valuation_reports,private.portfolio_member_valuations from public, anon, authenticated, service_role;

create function private.valid_portfolio_valuation(item jsonb,p_day date)
 returns boolean language plpgsql immutable set search_path = '' as $$
 declare key text;
  level numeric;
  close_price numeric;
  expected_signal text := 'pending';
  stageshape jsonb := item->'levels';
  scenario jsonb := item->'scenarios';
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
  if quote is not null and quote <> 'null'::jsonb then
   if jsonb_typeof(quote) is distinct from 'object' or jsonb_typeof(quote->'price') is distinct from 'number'
    or (quote->>'price')::numeric not between .000001 and 999999999
    or coalesce(quote->>'sessionDate','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    or (quote->>'sessionDate')::date not between p_day-14 and p_day
    or (item->>'market'='US' and (quote->>'sessionDate')::date is distinct from private.portfolio_us_session(p_day))
    or not exists (select 1 from jsonb_array_elements(item->'evidence') link
     where link->>'kind'='market' and link->>'date'=quote->>'sessionDate') then return false;
   end if;
   close_price := (quote->>'price')::numeric;
  end if;
  if item->>'status'='insufficient' then
   return coalesce(stageshape,'null'::jsonb)='null'::jsonb and coalesce(scenario,'null'::jsonb)='null'::jsonb
    and jsonb_array_length(item->'missing')>0 and item->>'signal'='pending';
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

create function private.portfolio_valuation_coverage(p_day date,p_user uuid default null)
 returns table(market text,symbol text) language sql stable set search_path = '' as $$
 with members as (
  select distinct m.user_id from public.memberships m join auth.users u on u.id=m.user_id
  where (p_user is null or p_user=m.user_id) and u.email_confirmed_at is not null and m.plan in ('research','pro')
   and m.status in ('active','canceling') and m.period_start<=now() and now()<m.period_end
 )
 select p.market,p.symbol from private.portfolio_positions p join members using (user_id)
 union select case when w.symbol ~ '^[0-9]{4,6}[A-Z]?$' then 'TW' else 'US' end,w.symbol
  from public.research_state r join members using (user_id)
  cross join lateral jsonb_array_elements_text(case when jsonb_typeof(r.payload->'watchlist')='array' then r.payload->'watchlist' else '[]'::jsonb end) w(symbol)
 union select case when f.symbol ~ '^[0-9]{4,6}[A-Z]?$' then 'TW' else 'US' end,f.symbol
  from private.member_official_news_follows f join members using(user_id)
 union select 'US',d.symbol from private.portfolio_daily_events d join members using (user_id)
  where d.action='sell' and d.execution_date between p_day-90 and p_day
$$;

create function private.portfolio_valuation_window(p_day date)
 returns table(start_at timestamptz,deadline_at timestamptz)
 language sql stable strict set search_path = '' as $$
 select (p_day + time '04:00') at time zone 'America/New_York',
        (p_day + time '05:30') at time zone 'America/New_York'
$$;

create function public.portfolio_valuation_scope(p_catalogue jsonb)
 returns jsonb language sql stable security definer set search_path = '' as $$
 with t as (select (now() at time zone 'Asia/Taipei')::date as day),
 clock as (select day,w.start_at as cutoff,w.deadline_at from t
  cross join lateral private.portfolio_valuation_window(t.day) w),
 catalogue as (
  select x.market,x.symbol from jsonb_to_recordset(p_catalogue) x(market text,symbol text) limit 220
 ), eligible as materialized (
  select * from catalogue union select a.* from t cross join lateral private.portfolio_valuation_coverage(t.day) a
 ), listings as materialized (
  select e.market,e.symbol from eligible e where e.market in ('US','TW') and e.symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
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
  'listings',coalesce((select jsonb_agg(to_jsonb(l) order by l.market,l.symbol) from listings l),'[]'::jsonb),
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

-- The collector also verifies SEC submissions for tickers outside the public news archive.
create function private.portfolio_verified_sec_earnings_date(p_report jsonb,p_cutoff timestamptz)
 returns text language sql stable set search_path = '' as $$
 select max(source->>'date') from jsonb_array_elements(p_report->'evidence') source
 where source->>'kind'='filing' and source->>'earnings'='true'
  and source->>'title' ~ ' disclosed results of operations \(SEC Form 8-K(/A)?\)$'
  and source->>'url' ~ '^https://www\.sec\.gov/Archives/edgar/data/[1-9][0-9]{0,9}/[0-9]{18}/[0-9]{10}-[0-9]{2}-[0-9]{6}-index\.html?$'
  and case when source->>'acceptedAt' ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$'
   then (source->>'acceptedAt')::timestamptz between p_cutoff-interval '90 days' and p_cutoff else false end
$$;

create function public.portfolio_valuation_collect(p_day date,p_rows jsonb)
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
    records.report->>'status'='ready' and records.report#>>'{quote,sessionDate}'=expected_session::text
    and (
     ((excluded.report->'missing' ? 'close-conflict') and excluded.report->>'quote' is null)
     or ((excluded.report->'missing' ? 'fund-price-basis') and excluded.report->>'method'='fund-market-range'
      and excluded.report#>>'{quote,sessionDate}'=expected_session::text)
    )
   );
  get diagnostics written = row_count;
  select count(*) filter (where r.report->>'status'='ready'),
   count(*) filter (where r.report#>>'{quote,sessionDate}'=expected_session::text),
   count(*) filter (where r.report->>'status'='insufficient'),max(r.saved_at)
    into ready_count,active_count,gap_count,saved_at_latest
   from private.portfolio_valuation_reports r join jsonb_array_elements(p_rows) requested
    on r.market=requested->>'market' and r.symbol=requested->>'symbol' where r.day=p_day;
  return jsonb_build_object('day',p_day,'session',expected_session,'saved',written,
   'ready',ready_count,'withCurrentQuotes',active_count,'insufficient',gap_count,
   'savedAt',saved_at_latest,'deadlineAt',deadline_at,'onTime',saved_at_latest<=deadline_at);
 end;
$$;

-- The existing private research automation can add owner-only analyses using its database session.
create function private.portfolio_member_valuation_scope(p_email text)
 returns jsonb language sql stable set search_path = '' as $$
 with target as materialized (
  select private.portfolio_chatgpt_research_member(p_email) as uid,(now() at time zone 'Asia/Taipei')::date as day
 ), period as (
  select t.uid,t.day,private.portfolio_us_session(t.day) as session,w.deadline_at
  from target t cross join lateral private.portfolio_valuation_window(t.day) w where t.uid is not null
 ), catalogue as (
  select p.catalogue from private.portfolio_market_catalogues p cross join target t
   where p.published_on<=t.day order by p.published_on desc,p.revision desc limit 1
 ), eligible(market,symbol) as (
  select e.* from target t cross join lateral private.portfolio_valuation_coverage(t.day,t.uid) e where t.uid is not null
  union select i.listing_market,i.symbol from private.official_company_news_instruments i
  union select 'US',b.symbol from private.portfolio_sector_benchmarks() b
  union select 'US',entry->>'symbol' from catalogue c cross join lateral jsonb_each(c.catalogue->'candidates') category
   cross join lateral jsonb_array_elements(category.value) entry
 ), sessions as (
  select distinct private.portfolio_us_session(t.day-n) as session from target t,generate_series(0,35) n
   where t.uid is not null and private.portfolio_us_session(t.day-n) is not null order by session desc limit 20
 ), observations as (
  select item->>'symbol' as symbol,f.day, item->'price' as price,item->'sources' as sources
  from period t join private.portfolio_daily_focus f on f.user_id=t.uid and f.day between t.day-6 and t.day
   and f.session_date=t.session and f.published_at<=now()
  cross join lateral jsonb_array_elements(f.research) item
  where item#>>'{price,session_date}'=t.session::text
  union all
  select r.symbol,r.day,r.price,(select jsonb_agg(
   jsonb_build_object('kind','market','date',r.session_date,'title',source->>'title','url',source->>'url'))
   from jsonb_array_elements(r.sources) source)
  from period t join private.portfolio_chatgpt_ai_research r on r.user_id=t.uid and r.day between t.day-6 and t.day
   and r.session_date=t.session and r.recorded_at<=now()
 ), archive as (
  select e.market||':'||e.symbol as key,jsonb_agg(a.link order by a.published_at desc,a.event_id) as links
  from eligible e cross join period t cross join lateral (
   select n.published_at,n.event_id,jsonb_build_object(
    'kind',case when n.event->>'kind' in ('filing','fund-filing') then 'filing' else 'issuer' end,
    'date',n.event->>'publishedOn','title',left(n.event#>>'{titles,en}',160),'url',n.event->>'url') as link
   from private.official_company_news_events n join private.official_company_news_sources s on s.source_id=n.source_id
   where e.market=s.market and n.symbols @> array[e.symbol] and n.published_at between now()-interval '30 days' and now()
    and n.first_seen_at<=now() and n.event->>'publishedOn'<=t.day::text
   order by n.published_at desc,n.event_id limit 5
  ) a group by e.market,e.symbol
 )
 select jsonb_build_object('day',t.day,'session',t.session,'cutoff_at',now(),'deadlineAt',t.deadline_at,
  'sessions',coalesce((select jsonb_agg(session order by session desc) from sessions),'[]'::jsonb),
  'quoteObservations',coalesce((select jsonb_agg(jsonb_build_object('symbol',o.symbol,'price',o.price,'sources',o.sources)
   order by o.symbol,o.day) from observations o join eligible e on (e.market,e.symbol)=('US',o.symbol)),'[]'::jsonb),
  'sources',coalesce((select jsonb_object_agg(key,links) from archive),'{}'::jsonb),
  'listings',coalesce((select jsonb_agg(jsonb_build_object('market',e.market,'symbol',e.symbol,
   'hasReport',r.symbol is not null,'ready',coalesce(r.report->>'status'='ready',false),
   'hasClose',coalesce(jsonb_typeof(r.report->'quote')='object',false)) order by e.market,e.symbol)
   from eligible e left join private.portfolio_member_valuations r on r.user_id=t.uid and r.day=t.day
    and (r.market,r.symbol)=(e.market,e.symbol)
   where e.market in ('US','TW') and e.symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'),'[]'::jsonb),
  'savedAt',saved.latest,'onTime',saved.latest<=t.deadline_at)
 from period t
 cross join lateral (select max(r.saved_at) as latest from private.portfolio_member_valuations r
  where r.user_id=t.uid and r.day=t.day) saved
$$;

create function private.record_member_daily_valuations(p_email text,p_day date,p_rows jsonb)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare member_id uuid := private.portfolio_chatgpt_research_member(p_email);
  written integer;
 begin
  if member_id is null then raise insufficient_privilege; end if;
  if p_day is distinct from (now() at time zone 'Asia/Taipei')::date
   or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 1000
   or exists (select 1 from jsonb_array_elements(p_rows) item where not private.valid_portfolio_valuation(item,p_day))
   or (select count(distinct (item->>'market',item->>'symbol')) from jsonb_array_elements(p_rows) item)<>jsonb_array_length(p_rows) then
   raise invalid_parameter_value;
  end if;
  if exists (select 1 from jsonb_array_elements(p_rows) item where jsonb_typeof(item->'quote')='object' and (
   select count(distinct regexp_replace(lower(split_part(link->>'url','/',3)),'^www\.',''))
   from jsonb_array_elements(item->'evidence') link
   where link->>'kind'='market' and link->>'date'=item#>>'{quote,sessionDate}')<2) then
   raise invalid_parameter_value;
  end if;
  if exists(select 1 from jsonb_array_elements(p_rows) item
   where not exists(select 1 from private.portfolio_valuation_coverage(p_day,member_id) c
    where (c.market,c.symbol)=(item->>'market',item->>'symbol'))
   and not exists(select 1 from private.official_company_news_instruments i where (i.listing_market,i.symbol)=(item->>'market',item->>'symbol'))
   and not (item->>'market'='US' and (exists(select 1 from private.portfolio_sector_benchmarks() b where b.symbol=item->>'symbol')
    or exists(select 1 from (select catalogue from private.portfolio_market_catalogues
     where published_on<=p_day order by published_on desc,saved_at desc,revision desc limit 1) latest
     cross join lateral jsonb_each(latest.catalogue->'candidates') groups
     cross join lateral jsonb_array_elements(groups.value) candidate where candidate->>'symbol'=item->>'symbol')))) then
   raise insufficient_privilege;
  end if;
  insert into private.portfolio_member_valuations as records(user_id,day,market,symbol,report)
   select member_id,p_day,item->>'market',item->>'symbol',item from jsonb_array_elements(p_rows) item
  on conflict (user_id,day,market,symbol) do update set report=(case
   when records.report->>'status'='ready' and excluded.report->>'status'='insufficient' then
    records.report||jsonb_build_object('quote',null,'signal','pending','missing',excluded.report->'missing',
     'missingDetails',excluded.report->'missingDetails')
   else excluded.report end),saved_at=clock_timestamp()
   where (records.report->>'status'='insufficient' and excluded.report->>'status'='ready')
    or (jsonb_typeof(records.report->'quote') is distinct from 'object' and jsonb_typeof(excluded.report->'quote')='object'
     and (records.report->>'status'='insufficient' or excluded.report->>'status'='ready'))
    or (jsonb_typeof(records.report->'quote')='object' and excluded.report->'quote'='null'::jsonb
     and excluded.report->'missing' ? 'close-conflict');
  get diagnostics written = row_count;
  return (select jsonb_build_object('day',p_day,'written',written,'savedAt',max(r.saved_at),'listings',count(*),
   'ready',count(*) filter(where r.report->>'status'='ready'),
   'withCurrentQuotes',count(*) filter(where jsonb_typeof(r.report->'quote')='object'),
   'deadlineAt',w.deadline_at,'onTime',max(r.saved_at)<=w.deadline_at)
   from private.portfolio_member_valuations r cross join private.portfolio_valuation_window(p_day) w
   where r.user_id=member_id and r.day=p_day group by w.deadline_at);
 end;
$$;

create function public.portfolio_daily_valuations(p_day date default null)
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
 select jsonb_build_object('day',m.day,'run',(select case when count(*)>0 then jsonb_build_object('day',m.day,'savedAt',max(saved_at),
   'listings',count(*),'ready',count(*) filter(where report->>'status'='ready'),
   'insufficient',count(*) filter(where report->>'status'='insufficient'),
   'withCurrentQuotes',count(*) filter(where jsonb_typeof(report->'quote')='object'),
   'deadlineAt',w.deadline_at,'onTime',max(saved_at)<=w.deadline_at) end from daily_reports),
  'listings',coalesce((select jsonb_agg(
   case when d.day>r.day then r.report||jsonb_build_object('latestCheck',jsonb_build_object(
    'day',d.day,'status',d.report->>'status','missingDetails',d.report->'missingDetails','quote',d.report->'quote')) else r.report end
   order by r.market,r.symbol) from reports r left join daily_reports d using(market,symbol)),'[]'::jsonb)) from member m
 cross join lateral private.portfolio_valuation_window(m.day) w
$$;

revoke all on function private.valid_portfolio_valuation(jsonb,date),private.portfolio_valuation_coverage(date,uuid),
 private.portfolio_valuation_window(date),
 private.portfolio_verified_sec_earnings_date(jsonb,timestamptz),
 private.portfolio_member_valuation_scope(text),private.record_member_daily_valuations(text,date,jsonb),public.portfolio_valuation_collect(date,jsonb),
 public.portfolio_valuation_scope(jsonb),public.portfolio_daily_valuations(date) from public, anon, authenticated, service_role;
grant execute on function public.portfolio_valuation_collect(date,jsonb),public.portfolio_valuation_scope(jsonb) to service_role;
grant execute on function public.portfolio_daily_valuations(date) to authenticated;

commit;
