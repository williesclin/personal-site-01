-- Shared evidence only. Never copy portfolio_member_valuations or personal quotes.
-- The US store remains constrained to its original licensed provider.
create table private.qpl_tw_closes (
 venue text not null check(venue in ('TWSE','TPEx')),
 symbol text not null check(symbol ~ '^[1-9][0-9]{3}$'),
 name text not null check(length(name) between 1 and 64),
 session_date date not null,
 close numeric not null check(close>0 and close<1000000000),
 received_at timestamptz not null default clock_timestamp(),
 primary key(session_date,symbol)
);
alter table private.qpl_tw_closes enable row level security;
revoke all on private.qpl_tw_closes from public, anon, authenticated;

-- A session is established by independent persisted TWSE evidence, never a client date.
create function private.qpl_tw_session(d date) returns date
language sql stable set search_path='' as $$
 select case when count(distinct r.report->>'marketSession')=1
   then min((r.report->>'marketSession')::date) end
 from private.portfolio_valuation_reports r
 where r.day=d and r.market='TW' and r.report->>'currency'='TWD'
   and r.report->>'method' in ('twse-close-reference','tw-etf-nav-reference')
   and r.report#>>'{quote,sessionDate}'=r.report->>'marketSession'
   and (r.report->>'marketSession')::date between d-13 and d
   and r.report->'evidence' @> jsonb_build_array(jsonb_build_object('kind','market',
     'url','https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL','date',r.report->>'marketSession'))
$$;
revoke all on function private.qpl_tw_session(date) from public,anon,authenticated;

-- Seed only trusted, consistent closes, preserving original receipt times.
insert into private.qpl_tw_closes(venue,symbol,name,session_date,close,received_at)
select 'TWSE',symbol,symbol,(report->>'marketSession')::date,
 min((report#>>'{quote,price}')::numeric),min(saved_at)
from private.portfolio_valuation_reports
where market='TW' and symbol ~ '^[1-9][0-9]{3}$'
 and report->>'method'='twse-close-reference' and report->>'currency'='TWD'
 and report#>>'{quote,sessionDate}'=report->>'marketSession'
 and (report->>'marketSession')::date between day-13 and day
 and day between (now() at time zone 'Asia/Taipei')::date-7 and (now() at time zone 'Asia/Taipei')::date
 and jsonb_typeof(report#>'{quote,price}')='number'
 and report->'evidence' @> jsonb_build_array(jsonb_build_object('kind','market',
  'url','https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL','date',report->>'marketSession'))
group by symbol,(report->>'marketSession')::date
having count(distinct (report#>>'{quote,price}')::numeric)=1
 and min((report#>>'{quote,price}')::numeric)>0 and max((report#>>'{quote,price}')::numeric)<1000000000;

-- An isolated write surface. Use existing scoped authentication with a fixed read-only
-- operation. No member or caller-supplied scope or credentials are reflected.
create function collector_internal.qpl_tw_snapshot(p_session date,p_venue text,p_rows jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 d date:=(now() at time zone 'Asia/Taipei')::date;
 added integer;
 matched integer;
begin
 perform collector_internal.dispatch('portfolio_valuation_scope','{"p_catalogue":[{"market":"TW","symbol":"2330"}]}'::jsonb);
 if p_session is null or p_session is distinct from private.qpl_tw_session(d)
   or coalesce(p_venue,'') not in ('TWSE','TPEx')
   or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 100 and 3000
   or octet_length(p_rows::text)>500000 then raise invalid_parameter_value; end if;
 if exists(select from jsonb_array_elements(p_rows) t where jsonb_typeof(t->'close') is distinct from 'number'
   or jsonb_typeof(t->'name') is distinct from 'string' or jsonb_typeof(t->'symbol') is distinct from 'string')
   or (select count(distinct t->>'symbol') from jsonb_array_elements(p_rows) t)<>jsonb_array_length(p_rows)
   then raise invalid_parameter_value; end if;
 perform pg_advisory_xact_lock(hashtextextended('qpl-tw:'||p_session::text,0));
 insert into private.qpl_tw_closes(venue,symbol,name,session_date,close)
 select p_venue,x.symbol,x.name,p_session,x.close from jsonb_to_recordset(p_rows) x(symbol text,name text,close numeric)
 on conflict do nothing;
 get diagnostics added=row_count;
 select count(*) into matched from jsonb_to_recordset(p_rows) x(symbol text,close numeric)
 join private.qpl_tw_closes q on q.session_date=p_session and q.symbol=x.symbol and q.venue=p_venue and q.close=x.close;
 if matched<>jsonb_array_length(p_rows) then raise exception 'conflicting close'; end if;
 update private.qpl_tw_closes q set name=x.name from jsonb_to_recordset(p_rows) x(symbol text,name text)
 where q.session_date=p_session and q.venue=p_venue and q.symbol=x.symbol and q.name=q.symbol and q.name<>x.name;
 return jsonb_build_object('session',p_session,'venue',p_venue,'added',added,'matched',matched);
end;
$$;
revoke all on function collector_internal.qpl_tw_snapshot(date,text,jsonb) from public,anon,authenticated;
grant execute on function collector_internal.qpl_tw_snapshot(date,text,jsonb) to anon;
create function public.qpl_tw_snapshot(p_session date,p_venue text,p_rows jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select collector_internal.qpl_tw_snapshot(p_session,p_venue,p_rows)
$$;
revoke all on function public.qpl_tw_snapshot(date,text,jsonb) from public,anon,authenticated;
grant execute on function public.qpl_tw_snapshot(date,text,jsonb) to anon;

-- Shadow by default. Only a reviewed model and the identical report and price may be shown.
create table private.qpl_ai_screen (
 day date not null, market text not null check(market in ('TW','US')),
 symbol text not null check(symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'),
 session_date date not null check(session_date<=day),
 price numeric not null check(price>0 and price<1000000000),
 report_saved_at timestamptz not null,
 version text not null check(version ~ '^[a-zA-Z0-9._-]{1,48}$'),
 score_rank integer not null check(score_rank between 1 and 5000),
 risk text not null check(risk in ('review','clear')),
 horizon integer not null default 60 check(horizon=60),
 evidence jsonb not null check(jsonb_typeof(evidence)='object'),
 approved_at timestamptz,
 primary key(day,market,symbol,version),
 check(approved_at is null or (approved_at>=report_saved_at and
   evidence @> '{"rights":true,"pointInTime":true,"outOfSample":true,"reviewed":true}'::jsonb))
);
create unique index qpl_ai_one_release on private.qpl_ai_screen(day,market,symbol) where approved_at is not null;
alter table private.qpl_ai_screen enable row level security;
revoke all on private.qpl_ai_screen from public,anon,authenticated;

create function public.qpl_shared_screen() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 d date:=(now() at time zone 'Asia/Taipei')::date;
 us date;
 tw date;
begin
 if auth.uid() is null or private.verified_member() is not true or private.has_portfolio_research_access() is not true
 then raise insufficient_privilege; end if;
 us:=private.portfolio_us_session(d);
 tw:=private.qpl_tw_session(d);
 return (
 with quotes as (
  select 'TW'::text market,symbol,name,venue,session_date,close from private.qpl_tw_closes where session_date=tw and received_at<=now()
  union all
  select 'US',c.symbol,c.symbol,'market-data-commercial',c.session_date,min(c.close)
  from private.portfolio_market_closes c
  where c.market='US' and c.session_date=us and c.source='market-data-commercial'
   and c.received_at<=now() and exists(select 1 from private.portfolio_valuation_reports r where r.day=d and
   r.market='US' and r.symbol=c.symbol and r.report->>'method' in ('equity-forward-eps','workday-forward-eps'))
  group by c.symbol,c.session_date having count(distinct c.close)=1
 ), reviews as (
  select a.* from private.qpl_ai_screen a join private.portfolio_valuation_reports r using(day,market,symbol)
   where a.day=d and a.approved_at<=now() and a.report_saved_at=r.saved_at
   and r.report->>'status'='ready' and (r.report->>'asOf')=d::text
   and jsonb_typeof(r.report->'scenarios')='object'
 )
 select jsonb_build_object('day',d,'sessions',jsonb_build_object('US',us,'TW',tw),
  'rows',coalesce(jsonb_agg(jsonb_build_object('market',q.market,'symbol',q.symbol,'name',q.name,
   'venue',q.venue,'session',q.session_date,'close',q.close,
   'review',case when a.version is not null then jsonb_build_object('version',a.version,
     'rank',a.score_rank,'risk',a.risk,'horizon',a.horizon) end)
   order by q.market,q.symbol),'[]'::jsonb))
 from quotes q left join reviews a on a.market=q.market and a.symbol=q.symbol
    and a.session_date=q.session_date and a.price=q.close
 );
end;
$$;
revoke all on function public.qpl_shared_screen() from public,anon,authenticated;
grant execute on function public.qpl_shared_screen() to authenticated;
notify pgrst,'reload schema';
