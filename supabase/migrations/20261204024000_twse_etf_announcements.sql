-- Add TWSE's issuer disclosure archive as a separate time slot so the two existing Worker shards keep their limits.
begin;

alter table private.official_company_news_sources
 drop constraint official_company_news_sources_collection_shard_check,
 add constraint official_company_news_sources_collection_shard_check check (collection_shard in (0,1,2));

insert into private.official_company_news_sources (source_id,symbols,market,sec_cik,legacy,collection_shard)
 values ('twse-etf-announcements',array['0050','006208'],'TW',null,false,2);

alter table private.official_news_daily_listing_checks
 drop constraint official_news_daily_listing_checks_scope_check,
 add constraint official_news_daily_listing_checks_scope_check
  check (scope in ('official-filings','etf-ex-dividend-schedule','etf-official-disclosures'));

-- Keep the existing observed records while moving them to the same IDs used by the live archive.
with records(old_id,new_id) as (values
 ('twse-etf-notice-0050-20261014-expired-distributions','twse-etf-disclosure-0050-20261014-1'),
 ('twse-etf-notice-006208-20261113-payment','twse-etf-disclosure-006208-20261113-1'),
 ('twse-etf-notice-006208-20261022-split-meeting','twse-etf-disclosure-006208-20261022-1')
)
update private.official_company_news_events e
set event_id=r.new_id, source_id='twse-etf-announcements', event=e.event || jsonb_build_object('id',r.new_id)
from records r where e.event_id=r.old_id;

-- The issuer page supplies the publication date and voting window, but no publication clock.
insert into private.official_company_news_events
 (event_id,source_id,symbols,published_at,first_seen_at,last_scheduled_at,event)
values ('fubon-etf-notice-006208-20261126-split-voting','twse-etf-announcements',array['006208'],
 '2026-11-26 00:00:00+08',statement_timestamp(),statement_timestamp(),
 jsonb_build_object('id','fubon-etf-notice-006208-20261126-split-voting','symbols',array['006208'],
  'kind','fund-notice','titles',jsonb_build_object(
    'en','006208 split proposal: electronic voting from November 27 through December 15',
    'zh','富邦台50分割提案，電子投票自11月27日至12月15日'),
  'publishedAt',null,'publishedOn','2026-11-26','eventOn','2026-11-27',
  'url','https://www.fubon.com/financialholdings/news/news_1261127_776351.htm','source','Fubon Financial'))
on conflict(event_id) do nothing;

create or replace function private.store_official_company_news(p_scheduled_at timestamptz, p_reports jsonb, p_shard integer)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  report jsonb;
  item jsonb;
  source_key text;
  source_symbols text[];
  official_cik text;
  item_symbols text[];
  item_id text;
  item_url text;
  twse_notice text[];
  accession text;
  item_published_at timestamptz;
  item_day date;
  observed_at timestamptz := clock_timestamp();
  written integer := 0;
  changed integer;
  succeeded integer := 0;
  total integer := 0;
 begin
  if (p_shard is not null and p_shard not in (0,1,2)) or p_scheduled_at is null or p_scheduled_at > observed_at + interval '5 minutes'
   or p_scheduled_at < observed_at - interval '1 day'
   or jsonb_typeof(p_reports) is distinct from 'array' or octet_length(p_reports::text) > 2000000 then
   raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_reports) <> (select count(*) from private.official_company_news_sources
    where (p_shard is null and legacy) or collection_shard = p_shard)
   or jsonb_array_length(p_reports) <> (select count(distinct value->>'source') from jsonb_array_elements(p_reports)) then
   raise invalid_parameter_value;
  end if;

  for report in select value from jsonb_array_elements(p_reports) order by value->>'source' loop
   source_key := report->>'source';
   select symbols, sec_cik into source_symbols, official_cik from private.official_company_news_sources
   where source_id = source_key and ((p_shard is null and legacy) or collection_shard = p_shard);
   if source_symbols is null or coalesce(report->>'status','') not in ('ok','unavailable')
    or jsonb_typeof(report->'events') is distinct from 'array' then
    raise invalid_parameter_value;
   end if;
   if jsonb_array_length(report->'events') > 300
    or (report->>'status' = 'unavailable' and jsonb_array_length(report->'events') <> 0) then
    raise invalid_parameter_value;
   end if;

   for item in select value from jsonb_array_elements(report->'events') loop
    item_id := item->>'id';
    item_url := item->>'url';
    if jsonb_typeof(item->'symbols') is distinct from 'array' or jsonb_typeof(item->'titles') is distinct from 'object'
     or coalesce(char_length(btrim(item->'titles'->>'en')),0) not between 1 and 320
     or coalesce(char_length(btrim(item->'titles'->>'zh')),0) not between 1 and 320
     or coalesce(item->>'publishedOn','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
     or coalesce(item->>'publishedAt','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$'
     or (item->>'eventOn' is not null and item->>'eventOn' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$') then
     raise invalid_parameter_value;
    end if;
    item_published_at := (item->>'publishedAt')::timestamptz;
    item_day := (item->>'publishedOn')::date;
    perform (item->>'eventOn')::date;
    select array_agg(value order by value) into item_symbols from jsonb_array_elements_text(item->'symbols');
    if item_symbols is null or cardinality(item_symbols) not between 1 and 2 or not (item_symbols <@ source_symbols)
     or item_published_at > observed_at + interval '5 minutes' or item_day > (observed_at at time zone 'Asia/Taipei')::date
     then raise invalid_parameter_value;
    end if;
    accession := substring(item_id from '[0-9]{10}-[0-9]{2}-[0-9]{6}$');
    twse_notice := regexp_match(item_id, '^twse-etf-disclosure-(0050|006208)-([0-9]{8})-([1-9][0-9]{0,3})$');
    if not coalesce(case
     when source_key = 'twse' then item_id ~ '^twse-[0-9a-f]{64}$' and item->>'source' = 'TWSE / MOPS'
      and item->>'kind' = 'announcement' and item_url = 'https://mops.twse.com.tw/'
     when source_key = 'twse-etf-calendar' then cardinality(item_symbols)=1
      and item_id = 'twse-etf-exdiv-' || item_symbols[1] || '-' || (item->>'eventOn')
      and item->>'kind' = 'fund-calendar' and item->>'source' = 'TWSE OpenAPI / ex-dividend calendar'
      and item_url = 'https://openapi.twse.com.tw/v1/exchangeReport/TWT48U_ALL'
     when source_key = 'twse-etf-announcements' then cardinality(item_symbols)=1
      and twse_notice[1]=item_symbols[1] and twse_notice[2]=to_char(item_day,'YYYYMMDD')
      and item_day=(item_published_at at time zone 'Asia/Taipei')::date
      and item->>'kind'='fund-notice' and item->>'source'='TWSE ETF announcement'
      and item_url='https://www.twse.com.tw/zh/ETFortune/announcement?company='
       || (case when item_symbols[1]='0050' then 'A00005' else 'A00010' end)
       || '&date=' || twse_notice[2] || '&seq=' || twse_notice[3] || '&fund=' || item_symbols[1] || '&type=all'
     when source_key like 'sec-fund-%' then item_id = 'fund-' || source_symbols[1] || '-' || accession and item->>'source' = 'SEC EDGAR'
      and item->>'kind' = 'fund-filing' and item_url = 'https://www.sec.gov/Archives/edgar/data/'
       || official_cik::bigint::text || '/' || replace(accession,'-','') || '/' || accession || '-index.htm'
     else item_id = 'sec-' || accession and item->>'source' = 'SEC EDGAR'
      and (item->>'kind' = 'filing' or (source_key = 'sec-0001046179' and item->>'kind' = 'monthly-revenue')
       or (source_key = 'sec-0001278680' and item->>'kind' = 'fund-filing'))
      and item_url = 'https://www.sec.gov/Archives/edgar/data/'
       || official_cik::bigint::text || '/' || replace(accession,'-','') || '/' || accession || '-index.html'
    end,false) then
     raise invalid_parameter_value;
    end if;

    insert into private.official_company_news_events as events
     (event_id, source_id, symbols, published_at, first_seen_at, last_scheduled_at, event)
    values (item_id, source_key, item_symbols, item_published_at, observed_at, p_scheduled_at,
     jsonb_build_object('id', item_id, 'symbols', item_symbols, 'kind', item->>'kind',
      'titles', jsonb_build_object('en', item->'titles'->>'en', 'zh', item->'titles'->>'zh'),
      'publishedAt', item->>'publishedAt', 'publishedOn', item->>'publishedOn', 'eventOn', item->>'eventOn',
      'url', item_url, 'source', item->>'source'))
    on conflict (event_id) do update set
     symbols = excluded.symbols,
     published_at = case when events.source_id='twse-etf-calendar' then events.published_at else excluded.published_at end,
     last_scheduled_at = excluded.last_scheduled_at,
     event = case when events.source_id='twse-etf-calendar' then excluded.event || jsonb_build_object(
       'publishedAt',events.event->>'publishedAt','publishedOn',events.event->>'publishedOn')
       when events.source_id='twse-etf-announcements' and excluded.event->>'eventOn' is null and events.event->>'eventOn' is not null then
        excluded.event || jsonb_build_object('eventOn',events.event->>'eventOn')
       else excluded.event end
    where events.source_id = excluded.source_id and (events.last_scheduled_at < excluded.last_scheduled_at
     or (events.last_scheduled_at = excluded.last_scheduled_at and events.event is distinct from excluded.event));
    get diagnostics changed = row_count;
    written := written + changed;
   end loop;

   insert into private.official_company_news_receipts as receipts (source_id, scheduled_at, checked_at, status, event_count)
   values (source_key, p_scheduled_at, observed_at, report->>'status', jsonb_array_length(report->'events'))
   on conflict (source_id, scheduled_at) do update set
    checked_at = excluded.checked_at, status = excluded.status, event_count = excluded.event_count
   where receipts.status = 'unavailable' and excluded.status = 'ok';
   total := total + 1;
   if exists (select 1 from private.official_company_news_receipts
    where source_id = source_key and scheduled_at = p_scheduled_at and status = 'ok') then
    succeeded := succeeded + 1;
   end if;
  end loop;

  return jsonb_build_object('status', case when succeeded = total then 'ready' when succeeded > 0 then 'partial' else 'unavailable' end,
   'sourcesWritten', total, 'sourcesSucceeded', succeeded, 'eventsWritten', written, 'scheduledAt', p_scheduled_at, 'shard', p_shard);
 end;
$$;

create or replace function private.refresh_official_news_daily_checks(p_day date)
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
   bool_or(s.source_id='twse-etf-calendar') as etf_calendar,
   bool_or(s.source_id='twse-etf-announcements') as etf_disclosures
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
  case when i.etf_disclosures then 'etf-official-disclosures' when i.etf_calendar then 'etf-ex-dividend-schedule' else 'official-filings' end,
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

create or replace function private.official_news_daily_checks_result(p_day date)
 returns jsonb language sql stable set search_path = '' as $$
 select jsonb_build_object('day',p_day,'listingsTotal',count(*),
  'listingsAttempted',count(*) filter (where sources_attempted>0),
  'listingsFullyAttempted',count(*) filter (where sources_expected>0 and sources_attempted=sources_expected),
  'listingsChecked',count(*) filter (where status not in ('pending','source-failed')),
  'sourceFailures',count(*) filter (where status='source-failed'),'pending',count(*) filter (where status='pending'),
  'lastAttemptAt',max(last_attempt_at),
  'checks',coalesce(jsonb_agg(jsonb_build_object('market',market,'symbol',symbol,'status',status,'scope',scope,
   'lastAttemptAt',last_attempt_at,'lastSuccessfulAt',last_success_at,
   'sourcesExpected',sources_expected,'sourcesAttempted',sources_attempted,'sourcesSucceeded',sources_succeeded)
   order by market,symbol),'[]'::jsonb))
 from private.official_news_daily_listing_checks where day=p_day;
$$;

create function public.collect_twse_etf_announcements(p_scheduled_at timestamptz,p_reports jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 checked_day date := (p_scheduled_at at time zone 'Asia/Taipei')::date;
 receipt jsonb;
begin
 if checked_day is null or not isfinite(checked_day) or extract(minute from p_scheduled_at at time zone 'UTC')<>22 then
  raise invalid_parameter_value;
 end if;
 perform pg_advisory_xact_lock(526192, checked_day-date '2000-01-01');
 receipt := private.store_official_company_news(p_scheduled_at,p_reports,2);
 perform private.refresh_official_news_daily_checks(checked_day);
 return receipt || jsonb_build_object('dailyChecks',private.official_news_daily_checks_result(checked_day)-'checks');
end;
$$;

revoke all on function public.collect_twse_etf_announcements(timestamptz,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.collect_twse_etf_announcements(timestamptz,jsonb) to service_role;

commit;
