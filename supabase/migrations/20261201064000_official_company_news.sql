begin;

create table private.official_company_news_sources (
 source_id text primary key,
 symbols text[] not null
);

insert into private.official_company_news_sources (source_id, symbols) values
 ('sec-0001045810', array['NVDA']), ('sec-0000789019', array['MSFT']),
 ('sec-0000002488', array['AMD']), ('sec-0001730168', array['AVGO']),
 ('sec-0001018724', array['AMZN']), ('sec-0000937966', array['ASML']),
 ('sec-0001046179', array['2330','TSM']),
 ('sec-fund-0001100663', array['IVV']), ('sec-fund-0000036405', array['VTI']),
 ('sec-fund-0001067839', array['QQQ']), ('sec-fund-0001364608', array['CIBR']),
 ('twse', array['2317','2330','2382','2454','3711','TSM']);

create table private.official_company_news_events (
 event_id text primary key,
 source_id text not null references private.official_company_news_sources,
 symbols text[] not null,
 published_at timestamptz not null,
 first_seen_at timestamptz not null,
 last_scheduled_at timestamptz not null,
 event jsonb not null
);

create index official_company_news_events_time_idx on private.official_company_news_events (published_at desc, event_id);
create index official_company_news_events_symbol_idx on private.official_company_news_events using gin (symbols);

create table private.official_company_news_receipts (
 source_id text not null references private.official_company_news_sources,
 scheduled_at timestamptz not null,
 checked_at timestamptz not null,
 status text not null check (status in ('ok','unavailable')),
 event_count integer not null check (event_count >= 0),
 primary key (source_id, scheduled_at),
 check (status = 'ok' or event_count = 0)
);

create index official_company_news_receipts_success_idx
 on private.official_company_news_receipts (source_id, scheduled_at desc) where status = 'ok';

alter table private.official_company_news_sources enable row level security;
alter table private.official_company_news_events enable row level security;
alter table private.official_company_news_receipts enable row level security;
revoke all on private.official_company_news_sources, private.official_company_news_events, private.official_company_news_receipts
 from public, anon, authenticated, service_role;

create function public.collect_official_company_news(p_scheduled_at timestamptz, p_reports jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  report jsonb;
  item jsonb;
  source_key text;
  source_symbols text[];
  item_symbols text[];
  item_id text;
  item_url text;
  accession text;
  item_published_at timestamptz;
  item_day date;
  observed_at timestamptz := clock_timestamp();
  written integer := 0;
  changed integer;
  succeeded integer := 0;
  total integer := 0;
 begin
  if p_scheduled_at is null or p_scheduled_at > observed_at + interval '5 minutes'
   or p_scheduled_at < observed_at - interval '1 day'
   or jsonb_typeof(p_reports) is distinct from 'array' or octet_length(p_reports::text) > 2000000 then
   raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_reports) <> (select count(*) from private.official_company_news_sources)
   or jsonb_array_length(p_reports) <> (select count(distinct value->>'source') from jsonb_array_elements(p_reports)) then
   raise invalid_parameter_value;
  end if;

  for report in select value from jsonb_array_elements(p_reports) order by value->>'source' loop
   source_key := report->>'source';
   select symbols into source_symbols from private.official_company_news_sources where source_id = source_key;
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
    if not coalesce(case
     when source_key = 'twse' then item_id ~ '^twse-[0-9a-f]{64}$' and item->>'source' = 'TWSE / MOPS'
      and item->>'kind' = 'announcement' and item_url = 'https://mops.twse.com.tw/'
     when source_key like 'sec-fund-%' then item_id = 'fund-' || source_symbols[1] || '-' || accession and item->>'source' = 'SEC EDGAR'
      and item->>'kind' = 'fund-filing' and item_url = 'https://www.sec.gov/Archives/edgar/data/'
       || right(source_key,10)::bigint::text || '/' || replace(accession,'-','') || '/' || accession || '-index.htm'
     else item_id = 'sec-' || accession and item->>'source' = 'SEC EDGAR'
      and (item->>'kind' = 'filing' or (source_key = 'sec-0001046179' and item->>'kind' = 'monthly-revenue'))
      and item_url = 'https://www.sec.gov/Archives/edgar/data/'
       || right(source_key,10)::bigint::text || '/' || replace(accession,'-','') || '/' || accession || '-index.html'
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
     symbols = excluded.symbols, published_at = excluded.published_at,
     last_scheduled_at = excluded.last_scheduled_at, event = excluded.event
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
   'sourcesWritten', total, 'sourcesSucceeded', succeeded, 'eventsWritten', written, 'scheduledAt', p_scheduled_at);
 end;
$$;

create function public.read_official_company_news(p_symbol text, p_limit integer default 10)
 returns jsonb language sql stable security definer set search_path = '' as $$
 with relevant as (
  select source_id from private.official_company_news_sources
  where p_symbol is null or symbols @> array[p_symbol]
 ), checked as (
  select relevant.source_id, latest.checked_at, latest.status, success.checked_at as success_at
  from relevant
  left join lateral (
   select checked_at, status from private.official_company_news_receipts where source_id = relevant.source_id
   order by scheduled_at desc limit 1
  ) latest on true
  left join lateral (
   select checked_at from private.official_company_news_receipts where source_id = relevant.source_id and status = 'ok'
   order by scheduled_at desc limit 1
  ) success on true
 ), latest_events as (
  select events.event, events.published_at, events.event_id from private.official_company_news_events events
  where (p_symbol is null or events.symbols @> array[p_symbol]) and events.published_at > now() - interval '90 days'
  order by events.published_at desc, events.event_id limit least(greatest(coalesce(p_limit,10),1),30)
 )
 select jsonb_build_object('events', coalesce((select jsonb_agg(event order by published_at desc, event_id) from latest_events),'[]'::jsonb),
  'status', case when count(*) > 0 and bool_and(coalesce(status = 'ok' and checked_at > now() - interval '2 hours',false)) then 'ready'
   when count(success_at) > 0 then 'partial' else 'unavailable' end,
  'checkedAt', max(checked_at), 'lastSuccessfulAt', max(success_at),
  'coverage', (select to_jsonb(array_agg(distinct symbol order by symbol)) from private.official_company_news_sources cross join lateral unnest(symbols) symbol))
 from checked;
$$;

revoke all on function public.collect_official_company_news(timestamptz,jsonb), public.read_official_company_news(text,integer)
 from public, anon, authenticated, service_role;
grant execute on function public.collect_official_company_news(timestamptz,jsonb) to service_role;
grant execute on function public.read_official_company_news(text,integer) to anon, authenticated;

commit;
