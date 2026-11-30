-- Apply to the member database. Keep shared market evidence independent of member positions.
begin;

create table private.portfolio_market_closes (
 market text not null check (market = 'US'),
 symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$'),
 session_date date not null,
 source text not null check (source = 'market-data-commercial'),
 close numeric not null check (close > 0 and close < 1000000000),
 received_at timestamptz not null default clock_timestamp(),
 primary key (market, symbol, session_date, source, received_at)
);

create table private.portfolio_daily_ai (
 day date not null,
 symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$'),
 received_at timestamptz not null default clock_timestamp(),
 model text not null,
 review jsonb not null,
 primary key (day, symbol)
);

create table private.portfolio_evidence_batches (
 day date primary key,
 cutoff_at timestamptz not null,
 frozen_at timestamptz not null default clock_timestamp(),
 expected_session date,
 method_version integer not null default 1
);

create table private.portfolio_daily_evidence (
 day date not null references private.portfolio_evidence_batches(day),
 market text not null check (market = 'US'),
 symbol text not null,
 observation jsonb not null,
 primary key (day, market, symbol)
);

alter table private.portfolio_market_closes enable row level security;
alter table private.portfolio_daily_ai enable row level security;
alter table private.portfolio_evidence_batches enable row level security;
alter table private.portfolio_daily_evidence enable row level security;

revoke all on private.portfolio_market_closes, private.portfolio_daily_ai,
 private.portfolio_evidence_batches, private.portfolio_daily_evidence from public, anon, authenticated;

-- Selected session is strictly before the New York date at the Taipei cutoff.
-- Half-day sessions are already complete by the next Taipei premarket run.
-- NYSE calendar: https://www.nyse.com/trade/hours-calendars
create function private.portfolio_us_session(p_day date)
 returns date language sql immutable set search_path = '' as $$
 select max(p_day - n)
 from generate_series(1,10) n
 where p_day between date '2026-01-12' and date '2028-12-31'
  and extract(isodow from p_day-n) between 1 and 5
  and p_day-n <> all(array[
   '2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25',
   '2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24',
   '2028-01-17','2028-02-21','2028-04-14','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25'
  ]::date[]);
$$;

create function private.portfolio_evidence_symbols(p_day date, p_live boolean)
 returns table(symbol text) language sql stable set search_path = '' as $$
 with eligible as (
  select distinct m.user_id from public.memberships m
  join auth.users u on u.id=m.user_id and u.email_confirmed_at is not null
  where m.plan in ('research','pro') and m.status in ('active','canceling')
   and m.period_start <= now() and m.period_end > now()
 ), symbols as (
  select i.symbol from public.research_issuers i
  union select b.symbol from private.portfolio_sector_benchmarks() b
  union select unnest(array['SPY','VTI'])
  union select p.symbol from private.portfolio_positions p join eligible e using (user_id)
   where p_live and p.market='US'
  union select w.symbol from public.research_state r join eligible e using (user_id)
   cross join lateral jsonb_array_elements_text(case when jsonb_typeof(r.payload->'watchlist')='array'
    then r.payload->'watchlist' else '[]'::jsonb end) w(symbol) where p_live
  union select v.symbol from private.portfolio_daily_events v join eligible e using (user_id)
   where p_live and v.action='sell' and v.execution_date between p_day-90 and p_day
  union select entry->>'symbol' from private.portfolio_daily_focus f
   cross join lateral jsonb_array_elements(f.universe) entry where f.day=p_day and not p_live
 )
 select symbols.symbol from symbols where symbols.symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$';
$$;

create function private.portfolio_source_links(p_symbol text,p_cutoff timestamptz)
 returns jsonb language sql stable set search_path = '' as $$
 select coalesce(jsonb_agg(to_jsonb(s) order by s.date desc, s.available_at desc, s.id), '[]'::jsonb) from (
  select d.id, d.kind, left(d.title,160) as title, d.canonical_url as url, d.published_on as date,
   greatest(d.first_seen_at, coalesce(d.published_at,d.first_seen_at)) as available_at
  from public.research_document_entities e join public.research_documents d on d.id=e.document_id
  where e.symbol=p_symbol and d.source_id='sec-edgar' and d.kind='filing'
   and d.canonical_url ~ '^https://www[.]sec[.]gov/Archives/edgar/data/'
   and d.published_on between (p_cutoff at time zone 'Asia/Taipei')::date - 7 and (p_cutoff at time zone 'Asia/Taipei')::date
   and d.first_seen_at <= p_cutoff and (d.published_at is null or d.published_at <= p_cutoff)
  order by d.published_on desc, available_at desc, d.id limit 5
 ) s;
$$;

-- These two RPCs are callable solely from the collection job's server credential.
create function public.portfolio_daily_collection_scope()
 returns jsonb language sql security definer set search_path = '' as $$
 with t as (select (now() at time zone 'Asia/Taipei')::date as day)
 select jsonb_build_object('day',t.day,'session',private.portfolio_us_session(t.day),
  'cutoff_at',(t.day + time '18:00') at time zone 'Asia/Taipei',
  'symbols',(select coalesce(jsonb_agg(q.symbol order by q.symbol),'[]'::jsonb) from private.portfolio_evidence_symbols(t.day,true) q),
  'filings',(select coalesce(jsonb_object_agg(q.symbol,q.links),'{}'::jsonb) from (
   select s.symbol,private.portfolio_source_links(s.symbol,least(now(),(t.day + time '18:00') at time zone 'Asia/Taipei')) links
   from private.portfolio_evidence_symbols(t.day,true) s
  ) q where q.links <> '[]'::jsonb)) from t;
$$;

create function public.portfolio_daily_collect(p_day date, p_closes jsonb, p_ai jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  cutoff timestamptz := (p_day + time '18:00') at time zone 'Asia/Taipei';
  expected date := private.portfolio_us_session(p_day);
  received timestamptz := clock_timestamp();
  close_count integer;
  ai_count integer;
 begin
  if p_day is distinct from (received at time zone 'Asia/Taipei')::date or received >= cutoff
   or jsonb_typeof(p_closes) is distinct from 'array' or jsonb_typeof(p_ai) is distinct from 'array'
   or jsonb_array_length(p_closes)>5000 or jsonb_array_length(p_ai)>100 then raise invalid_parameter_value;
  end if;
  perform pg_advisory_xact_lock(1820261130);
  insert into private.portfolio_market_closes(market,symbol,session_date,source,close,received_at)
  select 'US',x.symbol,x.session_date,'market-data-commercial',min(x.close),received
  from jsonb_to_recordset(p_closes) x(symbol text,session_date date,close numeric)
  join private.portfolio_evidence_symbols(p_day,true) q using (symbol)
  where x.session_date=expected
  group by x.symbol,x.session_date
  having count(distinct x.close)=1 and min(x.close) is distinct from (
   select existing.close from private.portfolio_market_closes existing
   where existing.market='US' and existing.symbol=x.symbol and existing.session_date=x.session_date
   order by existing.received_at desc limit 1);
  get diagnostics close_count = row_count;

  insert into private.portfolio_daily_ai(day,symbol,received_at,model,review)
  select p_day,x.symbol,received,'gpt-6.2-sol',jsonb_build_object(
   'en',x.en,'zh',x.zh,'risk_en',x.risk_en,'risk_zh',x.risk_zh,'citations',x.citations)
  from jsonb_to_recordset(p_ai) x(symbol text,en text,zh text,risk_en text,risk_zh text,citations jsonb)
  join private.portfolio_evidence_symbols(p_day,true) q using (symbol)
  where length(btrim(x.en)) between 1 and 700 and length(btrim(x.zh)) between 1 and 700
   and length(btrim(x.risk_en)) between 1 and 450 and length(btrim(x.risk_zh)) between 1 and 450
   and case when jsonb_typeof(x.citations)='array' then jsonb_array_length(x.citations) between 1 and 5
    and not exists (select 1 from jsonb_array_elements_text(x.citations) c(id) where not exists (
     select 1 from jsonb_array_elements(private.portfolio_source_links(x.symbol,received)) s where s->>'id'=c.id
    )) else false end
  on conflict (day,symbol) do nothing;
  get diagnostics ai_count = row_count;
  return jsonb_build_object('closes',close_count,'summaries',ai_count);
 end;
$$;

create function private.freeze_portfolio_evidence(p_day date default (now() at time zone 'Asia/Taipei')::date)
 returns integer language plpgsql set search_path = '' as $$
 declare
  cutoff timestamptz := (p_day + time '18:00') at time zone 'Asia/Taipei';
  expected date := private.portfolio_us_session(p_day);
  written integer;
 begin
  if p_day is distinct from (now() at time zone 'Asia/Taipei')::date or now()<cutoff then raise invalid_parameter_value; end if;
  insert into private.portfolio_evidence_batches(day,cutoff_at,expected_session)
   values(p_day,cutoff,expected) on conflict (day) do nothing;
  if not found then return 0; end if;

  insert into private.portfolio_daily_evidence(day,market,symbol,observation)
  select p_day,'US',q.symbol,jsonb_build_object('market','US','symbol',q.symbol,
   'close',case when c.close is not null then jsonb_build_object('value',c.close,'currency','USD',
    'session_date',c.session_date,'received_at',c.received_at,'source',c.source,
    'url','https://www.marketdata.app/docs/api/stocks/candles/') end,
   'filings',private.portfolio_source_links(q.symbol,cutoff),
   'ai',case when a.review is not null then a.review || jsonb_build_object('model',a.model,'received_at',a.received_at) end)
  from private.portfolio_evidence_symbols(p_day,false) q
  left join lateral (
   select c.close,c.session_date,c.received_at,c.source from private.portfolio_market_closes c
   where c.market='US' and c.symbol=q.symbol and c.session_date=expected and c.received_at<=cutoff
   order by c.received_at desc limit 1
  ) c on true
  left join private.portfolio_daily_ai a on a.day=p_day and a.symbol=q.symbol and a.received_at<=cutoff
   and not exists (
    select 1 from jsonb_array_elements_text(a.review->'citations') citation(id)
    where not exists (select 1 from jsonb_array_elements(private.portfolio_source_links(q.symbol,cutoff)) link where link->>'id'=citation.id)
   );
  get diagnostics written = row_count;
  return written;
 end;
$$;

-- Derive the allowed symbols from server-side member records. No caller-supplied account or ticker list.
create function private.member_portfolio_daily_evidence(p_day date)
 returns jsonb language sql stable security definer set search_path = '' as $$
 with member as materialized (
  select auth.uid() as uid
  where private.verified_member() and private.has_portfolio_research_access()
 ), scope as (
  select item->>'symbol' as symbol from member m join private.portfolio_daily_focus f on f.user_id=m.uid and f.day=p_day
   cross join lateral jsonb_array_elements(f.universe) item
  union select p.symbol from member m join private.portfolio_daily_positions p on p.user_id=m.uid and p.day=p_day
  union select p.symbol from member m join private.portfolio_positions p on p.user_id=m.uid and p.market='US'
   where p_day=(now() at time zone 'Asia/Taipei')::date
  union select w.symbol from member m join public.research_state r on r.user_id=m.uid
   cross join lateral jsonb_array_elements_text(case when jsonb_typeof(r.payload->'watchlist')='array'
    then r.payload->'watchlist' else '[]'::jsonb end) w(symbol)
   where p_day=(now() at time zone 'Asia/Taipei')::date
 )
 select jsonb_build_object('day',b.day,'cutoff_at',b.cutoff_at,'frozen_at',b.frozen_at,
  'expected_session',b.expected_session,'method_version',b.method_version,'listings',coalesce((select jsonb_agg(d.observation order by d.symbol)
   from private.portfolio_daily_evidence d join scope s using(symbol) where d.day=b.day and d.market='US'),'[]'::jsonb))
 from member m cross join private.portfolio_evidence_batches b where b.day=p_day;
$$;

create or replace function public.portfolio_daily_board(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with history as materialized (select public.portfolio_daily_history(p_day) as journal)
 select journal || jsonb_build_object(
  'focus',(select to_jsonb(f) - 'user_id' from private.portfolio_daily_focus f
    where f.user_id = (select auth.uid()) and f.day = (journal->>'day')::date),
  'sectors',(select jsonb_agg(to_jsonb(b) order by b.ordinal) from private.portfolio_sector_benchmarks() b),
  'watch',coalesce((select r.payload->'watchlist' from public.research_state r
    where r.user_id = (select auth.uid()) and (select private.has_portfolio_research_access())), '[]'::jsonb),
  'daily_evidence',private.member_portfolio_daily_evidence(coalesce(p_day,(now() at time zone 'Asia/Taipei')::date))
 ) from history where private.verified_member() and private.has_portfolio_research_access();
$$;

revoke all on function private.portfolio_us_session(date),private.portfolio_evidence_symbols(date,boolean),
 private.portfolio_source_links(text,timestamptz),private.freeze_portfolio_evidence(date),
 private.member_portfolio_daily_evidence(date),public.portfolio_daily_collection_scope(),
 public.portfolio_daily_collect(date,jsonb,jsonb) from public,anon,authenticated;
grant execute on function private.member_portfolio_daily_evidence(date) to authenticated;
grant execute on function public.portfolio_daily_collection_scope(),public.portfolio_daily_collect(date,jsonb,jsonb) to service_role;

-- The existing member snapshot runs at 18:00. Freeze after it, using the 18:00 cutoff.
select cron.schedule('quantpath_portfolio_evidence_freeze','2,12,22 10 * * *',$job$select private.freeze_portfolio_evidence();$job$);

commit;
