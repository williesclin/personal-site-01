-- Expand the official-source index without replacing existing event or run history.
begin;

alter table private.official_company_news_sources
 add column market text not null default 'US' check (market in ('US','TW')),
 add column sec_cik text check (sec_cik ~ '^[0-9]{10}$'),
 add column sec_series text check (sec_series ~ '^S[0-9]{9}$'),
 add column legacy boolean not null default false,
 add column collection_shard smallint not null default 0 check (collection_shard in (0,1));

-- Regulatory identities from SEC issuer and fund-series lists and TWSE open data.
insert into private.official_company_news_sources (source_id,symbols,market,sec_cik,legacy,collection_shard) values
 ('sec-0001045810', array['NVDA'], 'US', '0001045810', true, 0),
 ('sec-0000789019', array['MSFT'], 'US', '0000789019', true, 1),
 ('sec-0000002488', array['AMD'], 'US', '0000002488', true, 0),
 ('sec-0000050863', array['INTC'], 'US', '0000050863', false, 1),
 ('sec-0001730168', array['AVGO'], 'US', '0001730168', true, 0),
 ('sec-0001835632', array['MRVL'], 'US', '0001835632', false, 1),
 ('sec-0000804328', array['QCOM'], 'US', '0000804328', false, 0),
 ('sec-0000723125', array['MU'], 'US', '0000723125', false, 1),
 ('sec-0000006951', array['AMAT'], 'US', '0000006951', false, 0),
 ('sec-0000707549', array['LRCX'], 'US', '0000707549', false, 1),
 ('sec-0000319201', array['KLAC'], 'US', '0000319201', false, 0),
 ('sec-0000097210', array['TER'], 'US', '0000097210', false, 1),
 ('sec-0001097864', array['ON'], 'US', '0001097864', false, 0),
 ('sec-0001280452', array['MPWR'], 'US', '0001280452', false, 1),
 ('sec-0000006281', array['ADI'], 'US', '0000006281', false, 0),
 ('sec-0000827054', array['MCHP'], 'US', '0000827054', false, 1),
 ('sec-0001018724', array['AMZN'], 'US', '0001018724', true, 0),
 ('sec-0001652044', array['GOOGL'], 'US', '0001652044', false, 1),
 ('sec-0001326801', array['META'], 'US', '0001326801', false, 0),
 ('sec-0001341439', array['ORCL'], 'US', '0001341439', false, 1),
 ('sec-0000051143', array['IBM'], 'US', '0000051143', false, 0),
 ('sec-0001571996', array['DELL'], 'US', '0001571996', false, 1),
 ('sec-0001645590', array['HPE'], 'US', '0001645590', false, 0),
 ('sec-0001375365', array['SMCI'], 'US', '0001375365', false, 1),
 ('sec-0001596532', array['ANET'], 'US', '0001596532', false, 0),
 ('sec-0000858877', array['CSCO'], 'US', '0000858877', false, 1),
 ('sec-0001674101', array['VRT'], 'US', '0001674101', false, 0),
 ('sec-0001551182', array['ETN'], 'US', '0001551182', false, 1),
 ('sec-0001002047', array['NTAP'], 'US', '0001002047', false, 0),
 ('sec-0000813672', array['CDNS'], 'US', '0000813672', false, 1),
 ('sec-0000883241', array['SNPS'], 'US', '0000883241', false, 0),
 ('sec-0000769397', array['ADSK'], 'US', '0000769397', false, 1),
 ('sec-0000857005', array['PTC'], 'US', '0000857005', false, 0),
 ('sec-0001108524', array['CRM'], 'US', '0001108524', false, 1),
 ('sec-0001373715', array['NOW'], 'US', '0001373715', false, 0),
 ('sec-0001321655', array['PLTR'], 'US', '0001321655', false, 1),
 ('sec-0001640147', array['SNOW'], 'US', '0001640147', false, 0),
 ('sec-0000796343', array['ADBE'], 'US', '0000796343', false, 1),
 ('sec-0001441816', array['MDB'], 'US', '0001441816', false, 0),
 ('sec-0001561550', array['DDOG'], 'US', '0001561550', false, 1),
 ('sec-0001734722', array['PATH'], 'US', '0001734722', false, 0),
 ('sec-0001577526', array['AI'], 'US', '0001577526', false, 1),
 ('sec-0001840856', array['SOUN'], 'US', '0001840856', false, 0),
 ('sec-0001535527', array['CRWD'], 'US', '0001535527', false, 1),
 ('sec-0001327567', array['PANW'], 'US', '0001327567', false, 0),
 ('sec-0001713683', array['ZS'], 'US', '0001713683', false, 1),
 ('sec-0001262039', array['FTNT'], 'US', '0001262039', false, 0),
 ('sec-0001101239', array['EQIX'], 'US', '0001101239', false, 1),
 ('sec-0001297996', array['DLR'], 'US', '0001297996', false, 0),
 ('sec-0001474432', array['P'], 'US', '0001474432', false, 1),
 ('sec-0000937966', array['ASML'], 'US', '0000937966', true, 0),
 ('sec-0001046179', array['2330','TSM'], 'US', '0001046179', true, 1),
 ('sec-0001327811', array['WDAY'], 'US', '0001327811', false, 0),
 ('sec-0001278680', array['IAU'], 'US', '0001278680', false, 1),
 ('sec-fund-0001100663', array['IVV'], 'US', '0001100663', true, 0),
 ('sec-fund-0000036405', array['VTI'], 'US', '0000036405', true, 1),
 ('sec-fund-0001067839', array['QQQ'], 'US', '0001067839', true, 0),
 ('sec-fund-0001364608', array['CIBR'], 'US', '0001364608', true, 1),
 ('sec-fund-0001100663-ITOT', array['ITOT'], 'US', '0001100663', false, 0),
 ('sec-fund-0001100663-IXUS', array['IXUS'], 'US', '0001100663', false, 1),
 ('sec-fund-0001100663-SGOV', array['SGOV'], 'US', '0001100663', false, 0),
 ('sec-fund-0001378872-QQQM', array['QQQM'], 'US', '0001378872', false, 1),
 ('sec-fund-0001137360-SMH', array['SMH'], 'US', '0001137360', false, 0),
 ('sec-fund-0000930667-EWJ', array['EWJ'], 'US', '0000930667', false, 1),
 ('sec-fund-0000930667-EZU', array['EZU'], 'US', '0000930667', false, 0),
 ('sec-fund-0000794105-BND', array['BND'], 'US', '0000794105', false, 1),
 ('twse', array['2317','2330','2382','2454','3711','TSM'], 'TW', null, true, 0),
 ('twse-etf-calendar', array['0050','006208'], 'TW', null, false, 1)
on conflict (source_id) do update set symbols=excluded.symbols,market=excluded.market,
 sec_cik=excluded.sec_cik,legacy=excluded.legacy,collection_shard=excluded.collection_shard;

update private.official_company_news_sources s set sec_series=v.series
from (values
 ('sec-fund-0001100663','S000004310'), ('sec-fund-0000036405','S000002848'),
 ('sec-fund-0001067839','S000101292'), ('sec-fund-0001364608','S000050385'),
 ('sec-fund-0001100663-ITOT','S000004317'), ('sec-fund-0001100663-IXUS','S000038931'),
 ('sec-fund-0001100663-SGOV','S000068768'), ('sec-fund-0001378872-QQQM','S000069448'),
 ('sec-fund-0001137360-SMH','S000034411'), ('sec-fund-0000930667-EWJ','S000004249'),
 ('sec-fund-0000930667-EZU','S000004268'), ('sec-fund-0000794105-BND','S000002564')
) v(source_id,series) where s.source_id=v.source_id;

create table private.official_company_news_instruments (
 symbol text primary key,
 theme text not null,
 name text not null,
 aliases text not null,
 listing_market text not null check (listing_market in ('US','TW'))
);
alter table private.official_company_news_instruments enable row level security;
revoke all on private.official_company_news_instruments from public, anon, authenticated, service_role;

insert into private.official_company_news_instruments (symbol,theme,name,aliases,listing_market) values
 ('NVDA', 'chips', 'NVIDIA', '輝達 英偉達', 'US'),
 ('MSFT', 'cloud', 'Microsoft', '微軟', 'US'),
 ('AMD', 'chips', 'Advanced Micro Devices', '超微', 'US'),
 ('INTC', 'chips', 'Intel', '英特爾', 'US'),
 ('AVGO', 'chips', 'Broadcom', '博通', 'US'),
 ('MRVL', 'chips', 'Marvell Technology', '', 'US'),
 ('QCOM', 'chips', 'Qualcomm', '', 'US'),
 ('MU', 'chips', 'Micron Technology', '美光', 'US'),
 ('AMAT', 'equipment', 'Applied Materials', '', 'US'),
 ('LRCX', 'equipment', 'Lam Research', '', 'US'),
 ('KLAC', 'equipment', 'KLA', '', 'US'),
 ('TER', 'equipment', 'Teradyne', '', 'US'),
 ('ON', 'chips', 'onsemi', '', 'US'),
 ('MPWR', 'chips', 'Monolithic Power Systems', '', 'US'),
 ('ADI', 'chips', 'Analog Devices', '', 'US'),
 ('MCHP', 'chips', 'Microchip Technology', '', 'US'),
 ('AMZN', 'cloud', 'Amazon', '亞馬遜', 'US'),
 ('GOOGL', 'cloud', 'Alphabet', '谷歌 Google', 'US'),
 ('META', 'cloud', 'Meta Platforms', '臉書 Facebook', 'US'),
 ('ORCL', 'cloud', 'Oracle', '甲骨文', 'US'),
 ('IBM', 'cloud', 'IBM', '', 'US'),
 ('DELL', 'infrastructure', 'Dell Technologies', '', 'US'),
 ('HPE', 'infrastructure', 'Hewlett Packard Enterprise', '', 'US'),
 ('SMCI', 'infrastructure', 'Super Micro Computer', '美超微', 'US'),
 ('ANET', 'infrastructure', 'Arista Networks', '', 'US'),
 ('CSCO', 'infrastructure', 'Cisco Systems', '', 'US'),
 ('VRT', 'infrastructure', 'Vertiv', '', 'US'),
 ('ETN', 'infrastructure', 'Eaton', '', 'US'),
 ('NTAP', 'infrastructure', 'NetApp', '', 'US'),
 ('CDNS', 'equipment', 'Cadence Design Systems', '', 'US'),
 ('SNPS', 'equipment', 'Synopsys', '', 'US'),
 ('ADSK', 'software', 'Autodesk', '', 'US'),
 ('PTC', 'software', 'PTC', '', 'US'),
 ('CRM', 'software', 'Salesforce', '', 'US'),
 ('NOW', 'software', 'ServiceNow', '', 'US'),
 ('PLTR', 'software', 'Palantir Technologies', '', 'US'),
 ('SNOW', 'software', 'Snowflake', '', 'US'),
 ('ADBE', 'software', 'Adobe', '奧多比', 'US'),
 ('MDB', 'software', 'MongoDB', '', 'US'),
 ('DDOG', 'security', 'Datadog', '', 'US'),
 ('PATH', 'software', 'UiPath', '', 'US'),
 ('AI', 'software', 'C3.ai', '', 'US'),
 ('SOUN', 'software', 'SoundHound AI', '', 'US'),
 ('CRWD', 'security', 'CrowdStrike', '', 'US'),
 ('PANW', 'security', 'Palo Alto Networks', '', 'US'),
 ('ZS', 'security', 'Zscaler', '', 'US'),
 ('FTNT', 'security', 'Fortinet', '', 'US'),
 ('EQIX', 'infrastructure', 'Equinix', '', 'US'),
 ('DLR', 'infrastructure', 'Digital Realty', '', 'US'),
 ('P', 'infrastructure', 'Everpure', '', 'US'),
 ('IVV', 'funds', 'iShares Core S&P 500 ETF', '標普500 S&P500 大盤', 'US'),
 ('ITOT', 'funds', 'iShares Core S&P Total U.S. Stock Market ETF', '美國全市場', 'US'),
 ('IXUS', 'funds', 'iShares Core MSCI Total International Stock ETF', '國際股票 海外 非美', 'US'),
 ('QQQM', 'funds', 'Invesco NASDAQ 100 ETF', '納斯達克 Nasdaq', 'US'),
 ('SMH', 'funds', 'VanEck Semiconductor ETF', '半導體 semiconductor', 'US'),
 ('CIBR', 'funds', 'First Trust Nasdaq Cybersecurity ETF', '資安 cybersecurity', 'US'),
 ('0050', 'funds', 'Yuanta Taiwan 50 ETF', '元大 台灣50 台灣五十 Taiwan', 'TW'),
 ('006208', 'funds', 'Fubon Taiwan 50 ETF', '富邦 台50 Taiwan', 'TW'),
 ('EWJ', 'funds', 'iShares MSCI Japan ETF', '日本 Japan', 'US'),
 ('EZU', 'funds', 'iShares MSCI Eurozone ETF', '歐元區 Europe', 'US'),
 ('VTI', 'funds', 'Vanguard Morningstar Total Stock Market ETF', '美國全市場', 'US'),
 ('SGOV', 'funds', 'iShares 0-3 Month Treasury Bond ETF', '短債 國庫券', 'US'),
 ('BND', 'funds', 'Vanguard Total Bond Market ETF', '債券 bonds', 'US'),
 ('IAU', 'funds', 'iShares Gold Trust', '黃金 gold', 'US'),
 ('2330', 'chips', 'Taiwan Semiconductor Manufacturing Company', 'TSMC 台積電 臺積電 2330 TSM', 'TW'),
 ('TSM', 'chips', 'Taiwan Semiconductor Manufacturing Company', 'TSMC 台積電 臺積電 2330 TSM', 'US'),
 ('ASML', 'equipment', 'ASML Holding', '艾司摩爾 微影 曝光', 'US'),
 ('WDAY', 'software', 'Workday', '人資 財務 企業軟體', 'US'),
 ('2317', 'infrastructure', 'Hon Hai Precision Industry', '鴻海 鸿海 Foxconn 富士康', 'TW'),
 ('2382', 'infrastructure', 'Quanta Computer', '廣達 广达', 'TW'),
 ('2454', 'chips', 'MediaTek', '聯發科 联发科', 'TW'),
 ('3711', 'equipment', 'ASE Technology Holding', '日月光 日月光投控 ASE', 'TW'),
 ('QQQ', 'funds', 'Invesco QQQ', 'Nasdaq 100 納斯達克 ETF', 'US');

create index official_company_news_source_time_idx
 on private.official_company_news_events (source_id, published_at desc, event_id);

create function private.store_official_company_news(p_scheduled_at timestamptz, p_reports jsonb, p_shard integer)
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
  accession text;
  item_published_at timestamptz;
  item_day date;
  observed_at timestamptz := clock_timestamp();
  written integer := 0;
  changed integer;
  succeeded integer := 0;
  total integer := 0;
 begin
  if (p_shard is not null and p_shard not in (0,1)) or p_scheduled_at is null or p_scheduled_at > observed_at + interval '5 minutes'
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
    if not coalesce(case
     when source_key = 'twse' then item_id ~ '^twse-[0-9a-f]{64}$' and item->>'source' = 'TWSE / MOPS'
      and item->>'kind' = 'announcement' and item_url = 'https://mops.twse.com.tw/'
     when source_key = 'twse-etf-calendar' then cardinality(item_symbols)=1
      and item_id = 'twse-etf-exdiv-' || item_symbols[1] || '-' || (item->>'eventOn')
      and item->>'kind' = 'fund-calendar' and item->>'source' = 'TWSE OpenAPI / ex-dividend calendar'
      and item_url = 'https://openapi.twse.com.tw/v1/exchangeReport/TWT48U_ALL'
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

create or replace function public.collect_official_company_news(p_scheduled_at timestamptz, p_reports jsonb)
 returns jsonb language sql security definer set search_path = '' as $$
 select private.store_official_company_news(p_scheduled_at, p_reports, null);
$$;

create function public.collect_official_company_news_shard(p_scheduled_at timestamptz, p_shard integer, p_reports jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 begin
  if p_shard is null or p_shard <> (case when extract(minute from p_scheduled_at at time zone 'UTC') < 30 then 0 else 1 end) then
   raise invalid_parameter_value;
  end if;
  return private.store_official_company_news(p_scheduled_at, p_reports, p_shard);
 end;
$$;

create function public.search_official_company_news(
 p_symbol text default null, p_limit integer default 10, p_market text default null, p_theme text default null,
 p_from date default null, p_to date default null, p_query text default null, p_offset integer default 0
) returns jsonb language sql stable security definer set search_path = '' as $$
 with filters as (
  select coalesce(nullif(upper(btrim(p_symbol)), ''), case when exists (
    select 1 from private.official_company_news_instruments where symbol=upper(btrim(p_query))
   ) then upper(btrim(p_query)) end) as symbol,
   least(greatest(coalesce(p_limit,10),1),30) as requested,
   least(greatest(coalesce(p_offset,0),0),10000) as start_at,
   nullif(lower(left(btrim(p_query),100)), '') as keyword
 ), relevant as (
  select s.source_id,s.symbols,s.market,s.sec_series from private.official_company_news_sources s cross join filters f
  where (f.symbol is null or s.symbols @> array[f.symbol])
   and (p_market is null or s.market=p_market)
   and (p_theme is null or exists (select 1 from private.official_company_news_instruments i
    where i.symbol=any(s.symbols) and i.theme=p_theme and (f.symbol is null or i.symbol=f.symbol)))
 ), checked as (
  select relevant.*, latest.checked_at, latest.event_count, success.checked_at as success_at,
   case when latest.checked_at is null then 'pending'
    when latest.status='unavailable' then 'unavailable'
    when latest.checked_at <= now() - interval '2 hours' then 'stale'
    else 'ready' end as state
  from relevant
  left join lateral (
   select checked_at,status,event_count from private.official_company_news_receipts where source_id=relevant.source_id
   order by scheduled_at desc limit 1
  ) latest on true
  left join lateral (
   select checked_at from private.official_company_news_receipts where source_id=relevant.source_id and status='ok'
   order by scheduled_at desc limit 1
  ) success on true
 ), events as (
  select e.event || jsonb_build_object('market',s.market) as data, e.published_at, e.event_id
  from private.official_company_news_events e join relevant s using(source_id) cross join filters f
  where (f.symbol is null or e.symbols @> array[f.symbol])
   and (p_from is null or e.event->>'publishedOn' >= to_char(p_from,'YYYY-MM-DD'))
   and (p_to is null or e.event->>'publishedOn' <= to_char(p_to,'YYYY-MM-DD'))
   and (p_theme is null or exists (select 1 from private.official_company_news_instruments i
    where i.symbol=any(e.symbols) and i.theme=p_theme and (f.symbol is null or i.symbol=f.symbol)))
   and (f.keyword is null or (p_symbol is null and f.symbol is not null)
    or position(f.keyword in lower(concat_ws(' ',e.event->'titles'->>'en',e.event->'titles'->>'zh',e.event->>'kind',e.event->>'source',
     case when e.event->'titles'->>'en' ~* '(results of operations|SEC Form 10-[KQ])' then 'earnings results 財報 營運結果 季報 年報'
      when e.event->'titles'->>'en' ~* 'SEC Form NPORT-P' then 'fund holdings portfolio 持股 成分股 基金投資組合'
      when e.event->'titles'->>'en' ~* 'SEC Form (497|N-1A|485BPOS)' then 'prospectus 公開說明書' end))) > 0
    or exists (select 1 from private.official_company_news_instruments i where i.symbol=any(e.symbols)
     and position(f.keyword in lower(concat_ws(' ',i.name,i.aliases))) > 0))
  order by e.published_at desc,e.event_id
  limit (select requested+1 from filters) offset (select start_at from filters)
 ), visible as (
  select * from events order by published_at desc,event_id limit (select requested from filters)
 ), covered as (
  select array_agg(distinct symbol order by symbol) symbols from private.official_company_news_sources cross join lateral unnest(symbols) symbol
 ), pending as (
  select array_agg(i.symbol order by i.symbol) symbols from private.official_company_news_instruments i cross join covered
  where not (i.symbol=any(covered.symbols))
 )
 select jsonb_build_object(
  'events',coalesce((select jsonb_agg(data order by published_at desc,event_id) from visible),'[]'::jsonb),
  'status',case when count(*)>0 and bool_and(state='ready') then 'ready' when count(success_at)>0 then 'partial' else 'unavailable' end,
  'coverageStatus',case when count(*)>0 and count(checked_at)=0 then 'pending'
   when count(*)=0 and (select symbol from filters)=any(coalesce((select symbols from pending),'{}'::text[])) then 'pending'
   when count(*)=0 then 'unsupported' else 'configured' end,
  'checkedAt',max(checked_at),'lastSuccessfulAt',max(success_at),
  'coverage',to_jsonb(coalesce((select symbols from covered),'{}'::text[])),
  'pendingCoverage',to_jsonb(coalesce((select symbols from pending),'{}'::text[])),
  'sourceStates',coalesce(jsonb_agg(jsonb_build_object('id',source_id,'market',market,'symbols',symbols,'status',state,'seriesId',sec_series,
   'name',case when source_id='twse-etf-calendar' then 'TWSE OpenAPI · ETF ex-dividend schedule' end,
   'checkedAt',checked_at,'lastSuccessfulAt',success_at,'eventCount',case when state in ('ready','stale') then event_count end) order by source_id),'[]'::jsonb),
  'hasMore',(select count(*) from events) > (select requested from filters),
  'nextOffset',case when (select count(*) from events) > (select requested from filters)
   and (select start_at+requested from filters)<=10000 then (select start_at+requested from filters) end)
 from checked;
$$;

create or replace function public.read_official_company_news(p_symbol text, p_limit integer default 10)
 returns jsonb language sql stable security definer set search_path = '' as $$
 select public.search_official_company_news(p_symbol,p_limit);
$$;

create function public.official_company_news_admin_metrics()
 returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('totalEvents',(select count(*) from private.official_company_news_events),
  'sourcesConfigured',(select count(*) from private.official_company_news_sources),
  'totalReceipts',count(*),'latestSlot',max(scheduled_at),'latestCheckedAt',max(checked_at))
 from private.official_company_news_receipts;
$$;

revoke all on function private.store_official_company_news(timestamptz,jsonb,integer),
 public.collect_official_company_news(timestamptz,jsonb), public.collect_official_company_news_shard(timestamptz,integer,jsonb),
 public.search_official_company_news(text,integer,text,text,date,date,text,integer), public.read_official_company_news(text,integer),
 public.official_company_news_admin_metrics()
 from public, anon, authenticated, service_role;
grant execute on function public.collect_official_company_news(timestamptz,jsonb), public.collect_official_company_news_shard(timestamptz,integer,jsonb) to service_role;
grant execute on function public.official_company_news_admin_metrics() to service_role;
grant execute on function public.search_official_company_news(text,integer,text,text,date,date,text,integer), public.read_official_company_news(text,integer)
 to anon, authenticated;

commit;
