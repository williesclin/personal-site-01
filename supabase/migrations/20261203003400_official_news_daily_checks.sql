-- Save the daily listing coverage independently of any editorial publishing activity.
begin;

-- These citations document verified issuer disclosures outside the narrower TWSE OpenAPI ex-date calendar.
with notices(event_id, symbol, kind, en, zh, published_at, event_day, url, source) as (values
 ('twse-etf-notice-0050-20261014-expired-distributions','0050','fund-notice',
  'Yuanta Taiwan 50 to return expired unclaimed distributions to fund assets',
  '元大台灣50將逾期未領收益分配併回基金資產',
  '2026-10-14 17:33:53+08'::timestamptz,'2026-12-31',
  'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00005&date=20261014&fund=0050&seq=1&type=distribution','TWSE ETF announcement'),
 ('twse-etf-notice-006208-20261113-payment','006208','fund-notice',
  'Fubon Taiwan 50 announces NT$3.880 per unit distribution payable December 10',
  '富邦台50公告每單位配息新台幣 3.880 元，12 月 10 日發放',
  '2026-11-13 15:55:10+08'::timestamptz,'2026-12-10',
  'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00010&date=20261113&fund=006208&seq=1&type=all','TWSE ETF announcement'),
 ('twse-etf-notice-006208-20261022-split-meeting','006208','fund-notice',
  'Fubon Taiwan 50 schedules a December 18 unitholder vote on proposed split',
  '富邦台50公告12月18日召開受益人會議審議分割提案',
  '2026-10-22 17:29:58+08'::timestamptz,'2026-12-18',
  'https://www.twse.com.tw/zh/ETFortune/announcement?company=A00010&date=20261022&fund=006208&seq=1&type=other','TWSE ETF announcement')
)
insert into private.official_company_news_events
 (event_id,source_id,symbols,published_at,first_seen_at,last_scheduled_at,event)
select event_id,'twse-etf-calendar',array[symbol],published_at,statement_timestamp(),statement_timestamp(),
 jsonb_build_object('id',event_id,'symbols',array[symbol],'kind',kind,'titles',jsonb_build_object('en',en,'zh',zh),
  'publishedAt',to_char(published_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
  'publishedOn',to_char(published_at at time zone 'Asia/Taipei','YYYY-MM-DD'),
  'eventOn',event_day,'url',url,'source',source)
from notices
on conflict (event_id) do nothing;

create table private.official_news_daily_listing_checks (
 day date not null,
 symbol text not null references private.official_company_news_instruments(symbol),
 market text not null check (market in ('US','TW')),
 scope text not null check (scope in ('official-filings','etf-ex-dividend-schedule')),
 status text not null check (status in ('pending','new-item','no-new-item','next-confirmed','source-failed')),
 last_attempt_at timestamptz,
 last_success_at timestamptz,
 sources_expected integer not null check (sources_expected >= 0),
 sources_attempted integer not null check (sources_attempted between 0 and sources_expected),
 sources_succeeded integer not null check (sources_succeeded between 0 and sources_attempted),
 primary key (day,symbol)
);
alter table private.official_news_daily_listing_checks enable row level security;
revoke all on private.official_news_daily_listing_checks from public, anon, authenticated, service_role;

create function private.refresh_official_news_daily_checks(p_day date)
 returns void language sql set search_path = '' as $$
 with bounds as (
  select p_day::timestamp at time zone 'Asia/Taipei' as start_at,
   (p_day+1)::timestamp at time zone 'Asia/Taipei' as end_at
 ), source_checks as (
  select s.source_id,s.symbols,max(r.checked_at) as last_attempt_at,
   max(r.checked_at) filter (where r.status='ok') as last_success_at,
   max(r.scheduled_at) filter (where r.status='ok') as last_success_schedule
  from private.official_company_news_sources s cross join bounds b
  left join private.official_company_news_receipts r on r.source_id=s.source_id
   and r.scheduled_at>=b.start_at and r.scheduled_at<b.end_at
  group by s.source_id,s.symbols
 ), listing_checks as (
  select i.symbol,i.listing_market,count(s.source_id)::integer as sources_expected,
   count(s.last_attempt_at)::integer as sources_attempted,count(s.last_success_at)::integer as sources_succeeded,
   max(s.last_attempt_at) as last_attempt_at,max(s.last_success_at) as last_success_at,
   bool_or(s.source_id='twse-etf-calendar') as etf_calendar
  from private.official_company_news_instruments i left join source_checks s on i.symbol=any(s.symbols)
  group by i.symbol,i.listing_market
 ), listing_events as (
  select i.symbol,
   bool_or(e.published_at>=b.start_at and e.published_at<b.end_at
    and e.event->>'kind'<>'fund-calendar') as new_item,
   bool_or(e.event->>'eventOn'>to_char(p_day,'YYYY-MM-DD') and
    (e.event->>'kind'<>'fund-calendar' or e.last_scheduled_at=s.last_success_schedule)) as next_confirmed
  from listing_checks i join source_checks s on i.symbol=any(s.symbols)
  join private.official_company_news_events e on e.source_id=s.source_id and e.symbols @> array[i.symbol]
  cross join bounds b
  where e.published_at<b.end_at and (e.published_at>=b.start_at or e.event->>'eventOn'>to_char(p_day,'YYYY-MM-DD'))
  group by i.symbol
 )
 insert into private.official_news_daily_listing_checks as checks
 (day,symbol,market,scope,status,last_attempt_at,last_success_at,sources_expected,sources_attempted,sources_succeeded)
 select p_day,i.symbol,i.listing_market,
  case when i.etf_calendar then 'etf-ex-dividend-schedule' else 'official-filings' end,
  case when i.sources_expected=0 or i.sources_attempted<i.sources_expected then 'pending'
   when i.sources_succeeded<i.sources_expected then 'source-failed'
   when e.new_item then 'new-item'
   when e.next_confirmed then 'next-confirmed'
   else 'no-new-item' end,
  i.last_attempt_at,i.last_success_at,i.sources_expected,i.sources_attempted,i.sources_succeeded
 from listing_checks i left join listing_events e using(symbol)
 on conflict(day,symbol) do update set market=excluded.market,scope=excluded.scope,status=excluded.status,
  last_attempt_at=excluded.last_attempt_at,last_success_at=excluded.last_success_at,
  sources_expected=excluded.sources_expected,sources_attempted=excluded.sources_attempted,
  sources_succeeded=excluded.sources_succeeded;
$$;

create function private.official_news_daily_checks_result(p_day date)
 returns jsonb language sql stable set search_path = '' as $$
 select jsonb_build_object('day',p_day,'listingsTotal',count(*),
  'listingsAttempted',count(*) filter (where sources_attempted>0),
  'listingsChecked',count(*) filter (where status not in ('pending','source-failed')),
  'sourceFailures',count(*) filter (where status='source-failed'),'pending',count(*) filter (where status='pending'),
  'lastAttemptAt',max(last_attempt_at),
  'checks',coalesce(jsonb_agg(jsonb_build_object('market',market,'symbol',symbol,'status',status,'scope',scope,
   'lastAttemptAt',last_attempt_at,'lastSuccessfulAt',last_success_at,
   'sourcesExpected',sources_expected,'sourcesAttempted',sources_attempted,'sourcesSucceeded',sources_succeeded)
   order by market,symbol),'[]'::jsonb))
 from private.official_news_daily_listing_checks where day=p_day;
$$;

create function public.read_official_news_daily_checks(p_day date)
 returns jsonb language sql stable security definer set search_path = '' as $$
 select private.official_news_daily_checks_result(p_day);
$$;

create or replace function public.news_editorial_daily_status(p_limit integer default 14)
 returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
 if private.is_admin() is distinct from true then
  raise insufficient_privilege using message = 'Editorial receipts require administrator access';
 end if;
 return (
  with recent as (
   select day from private.news_editorial_daily_receipts
   union
   select day from private.official_news_daily_listing_checks
   order by day desc limit least(greatest(coalesce(p_limit,14),1),28)
  ), coverage as (
   select day,private.official_news_daily_checks_result(day) as data from recent
  )
  select coalesce(jsonb_agg(jsonb_build_object(
   'day',c.day,'checkedAt',coalesce(r.checked_at,(c.data->>'lastAttemptAt')::timestamptz),
   'issuers',coalesce(r.issuer_count,0),'checked',coalesce(r.checked_issuers,0),
   'listingsTotal',coalesce(r.listing_count,0),'listingsChecked',coalesce(r.checked_listings,0),
   'sourceFailures',coalesce(r.source_failures,0),'drafts',coalesce(r.drafts,0),
   'published',coalesce(r.published,0),'updates',coalesce(r.corrections,0),
   'revision',r.revision,'checks',coalesce(r.checks,'[]'::jsonb),'editorialRecorded',r.day is not null,
   'dailyCoverage',case when (c.data->>'listingsTotal')::int>0 then c.data end
  ) order by c.day desc),'[]'::jsonb)
  from coverage c left join private.news_editorial_daily_receipts r using(day)
 );
end;
$$;

create or replace function public.collect_official_company_news_shard(p_scheduled_at timestamptz, p_shard integer, p_reports jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 checked_day date := (p_scheduled_at at time zone 'Asia/Taipei')::date;
 receipt jsonb;
begin
 if checked_day is null or not isfinite(checked_day) or p_shard is null
   or p_shard <> (case when extract(minute from p_scheduled_at at time zone 'UTC') < 30 then 0 else 1 end) then
  raise invalid_parameter_value;
 end if;
 perform pg_advisory_xact_lock(526192, checked_day-date '2000-01-01');
 receipt := private.store_official_company_news(p_scheduled_at, p_reports, p_shard);
 perform private.refresh_official_news_daily_checks(checked_day);
 return receipt || jsonb_build_object('dailyChecks',private.official_news_daily_checks_result(checked_day)-'checks');
end;
$$;

revoke all on function private.refresh_official_news_daily_checks(date),
 private.official_news_daily_checks_result(date),public.read_official_news_daily_checks(date)
 from public, anon, authenticated, service_role;
grant execute on function public.read_official_news_daily_checks(date) to service_role;

commit;
