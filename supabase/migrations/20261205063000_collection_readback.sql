begin;

create schema collector_internal;
revoke all on schema collector_internal from public, anon, authenticated, service_role;
grant usage on schema collector_internal to anon, service_role;

-- Install only SHA-256 digests of 32 random bytes encoded as lowercase hex.
-- The Worker sends the original hex token in an HTTPS request header.
create table collector_internal.credentials (
 scope text primary key check (scope in ('official-news','shared-valuation')),
 token_digest bytea not null check (octet_length(token_digest)=32)
);
alter table collector_internal.credentials enable row level security;
revoke all on collector_internal.credentials from public, anon, authenticated, service_role;

create function collector_internal.news_slot(p_scheduled_at timestamptz,p_shard integer)
 returns jsonb language sql stable security definer set search_path = '' as $$
 select jsonb_build_object('scheduledAt',p_scheduled_at,'shard',p_shard,'sourcesExpected',count(*),
  'sourcesStored',count(r.source_id),'sourcesSucceeded',count(*) filter (where r.status='ok'))
 from private.official_company_news_sources s
 left join private.official_company_news_receipts r on r.source_id=s.source_id and r.scheduled_at=p_scheduled_at
 where s.collection_shard=p_shard
$$;

create function collector_internal.valuation_rows(p_day date,p_listings jsonb)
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
  select jsonb_build_object('day',p_day,'session',expected_session,'stored',count(r.symbol),
   'ready',count(*) filter (where r.report->>'status'='ready'),
   'withCurrentQuotes',count(*) filter (where r.report#>>'{quote,sessionDate}'=expected_session::text),
   'usable',count(*) filter (where r.report->>'status'='ready' and r.report#>>'{quote,sessionDate}'=expected_session::text),
   'onTime',count(*) filter (where r.saved_at<=deadline),
   'insufficient',count(*) filter (where r.report->>'status'='insufficient'),
   'missingListings',coalesce(jsonb_agg(jsonb_build_object('market',l.market,'symbol',l.symbol) order by l.market,l.symbol)
    filter (where r.symbol is null),'[]'::jsonb),
   'savedAt',max(r.saved_at),'deadlineAt',deadline)
  into summary
  from jsonb_to_recordset(p_listings) as l(market text,symbol text)
  left join private.portfolio_valuation_reports r on r.day=p_day and r.market=l.market and r.symbol=l.symbol;
  return summary;
 end;
$$;

create function public.read_official_news_collection_receipt(p_scheduled_at timestamptz,p_shard integer)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select collector_internal.news_slot(p_scheduled_at,p_shard);
$$;

create function public.portfolio_valuation_readback(p_day date,p_listings jsonb)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select collector_internal.valuation_rows(p_day,p_listings);
$$;

create function collector_internal.dispatch(p_operation text,p_arguments jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  expected_scope text;
  token text;
  stored_digest bytea;
  supplied_digest bytea;
  difference integer := 0;
  scheduled_at timestamptz;
  target_day date;
  shard integer;
  slot_minute integer;
 begin
  expected_scope:=case
   when p_operation in ('collect_official_company_news_shard','collect_twse_etf_announcements',
    'read_official_news_daily_checks','read_official_news_collection_receipt','official_company_news_admin_metrics')
    then 'official-news'
   when p_operation in ('portfolio_valuation_scope','portfolio_valuation_collect','portfolio_valuation_readback')
    then 'shared-valuation'
  end;
  token:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-qpl-collection-token';
  if expected_scope is null or coalesce(token,'') !~ '^[a-f0-9]{64}$' then
   raise insufficient_privilege;
  end if;
  select c.token_digest into stored_digest from collector_internal.credentials c where c.scope=expected_scope;
  supplied_digest:=sha256(convert_to(token,'UTF8'));
  if stored_digest is null then raise insufficient_privilege; end if;
  for i in 0..31 loop
   difference:=difference | (get_byte(stored_digest,i) # get_byte(supplied_digest,i));
  end loop;
  if difference<>0 then raise insufficient_privilege; end if;
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  if jsonb_typeof(p_arguments) is distinct from 'object' or octet_length(p_arguments::text)>2010000 then
   raise invalid_parameter_value;
  end if;
  if p_operation in ('collect_official_company_news_shard','collect_twse_etf_announcements','read_official_news_collection_receipt') then
   if coalesce(p_arguments->>'p_scheduled_at','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{3}Z$' then
    raise invalid_parameter_value;
   end if;
   scheduled_at:=(p_arguments->>'p_scheduled_at')::timestamptz;
   slot_minute:=extract(minute from scheduled_at at time zone 'UTC');
   if scheduled_at<now()-interval '1 day' or scheduled_at>now()+interval '5 minutes'
    or slot_minute not in (7,22,37) or date_trunc('minute',scheduled_at)<>scheduled_at then
    raise invalid_parameter_value;
   end if;
   if p_operation='collect_twse_etf_announcements' then
    return public.collect_twse_etf_announcements(scheduled_at,p_arguments->'p_reports');
   end if;
   if coalesce(p_arguments->>'p_shard','') !~ '^[012]$' then raise invalid_parameter_value; end if;
   shard:=(p_arguments->>'p_shard')::integer;
   if shard<>(case slot_minute when 7 then 0 when 37 then 1 else 2 end) then raise invalid_parameter_value; end if;
   if p_operation='read_official_news_collection_receipt' then
    return collector_internal.news_slot(scheduled_at,shard);
   end if;
   return public.collect_official_company_news_shard(scheduled_at,shard,p_arguments->'p_reports');
  end if;
  if p_operation='official_company_news_admin_metrics' then return public.official_company_news_admin_metrics(); end if;
  if p_operation='portfolio_valuation_scope' then
   if jsonb_typeof(p_arguments->'p_catalogue') is distinct from 'array'
    or jsonb_array_length(p_arguments->'p_catalogue') not between 1 and 220 then raise invalid_parameter_value; end if;
   return public.portfolio_valuation_scope(p_arguments->'p_catalogue');
  end if;
  if coalesce(p_arguments->>'p_day','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise invalid_parameter_value; end if;
  target_day:=(p_arguments->>'p_day')::date;
  if p_operation='read_official_news_daily_checks' then
   if target_day not between (now() at time zone 'Asia/Taipei')::date-1 and (now() at time zone 'Asia/Taipei')::date then
    raise invalid_parameter_value;
   end if;
   return public.read_official_news_daily_checks(target_day);
  end if;
  if p_operation='portfolio_valuation_readback' then return collector_internal.valuation_rows(target_day,p_arguments->'p_listings'); end if;
  if jsonb_typeof(p_arguments->'p_rows') is distinct from 'array'
   or jsonb_array_length(p_arguments->'p_rows') not between 1 and 18 then raise invalid_parameter_value; end if;
  return public.portfolio_valuation_collect(target_day,p_arguments->'p_rows');
 end;
$$;

create function public.qpl_collection_rpc(p_operation text,p_arguments jsonb)
 returns jsonb language sql security invoker set search_path = '' as $$
 select collector_internal.dispatch(p_operation,p_arguments);
$$;

revoke all on function collector_internal.news_slot(timestamptz,integer),collector_internal.valuation_rows(date,jsonb),
 collector_internal.dispatch(text,jsonb),public.read_official_news_collection_receipt(timestamptz,integer),
 public.portfolio_valuation_readback(date,jsonb),public.qpl_collection_rpc(text,jsonb)
 from public, anon, authenticated, service_role;

grant execute on function collector_internal.news_slot(timestamptz,integer),collector_internal.valuation_rows(date,jsonb),
 public.read_official_news_collection_receipt(timestamptz,integer),public.portfolio_valuation_readback(date,jsonb) to service_role;
grant execute on function collector_internal.dispatch(text,jsonb), public.qpl_collection_rpc(text,jsonb) to anon;

notify pgrst,'reload schema';
commit;
