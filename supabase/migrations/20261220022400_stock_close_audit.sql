-- Members project only. No provider or credential changes. Only raw US closes.
-- NYSE published calendars, including the Jan 9 2025 national day of mourning.
-- https://ir.theice.com/press/news-details/2022/NYSE-Group-Announces-2023-2024-and-2025-Holiday-and-Early-Closings-Calendar/default.aspx
-- https://www.nyse.com/trade/hours-calendars
CREATE OR REPLACE FUNCTION private.portfolio_us_session(p_day date)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 select max(p_day - n)
 from generate_series(1,10) n
 where p_day between date '2023-01-04' and date '2028-12-31'
  and p_day - n >= date '2023-01-01'
  and extract(isodow from p_day-n) between 1 and 5
  and p_day-n <> all(array[
   '2023-01-02','2023-01-16','2023-02-20','2023-04-07','2023-05-29','2023-06-19','2023-07-04','2023-09-04','2023-11-23','2023-12-25',
   '2024-01-01','2024-01-15','2024-02-19','2024-03-29','2024-05-27','2024-06-19','2024-07-04','2024-09-02','2024-11-28','2024-12-25',
   '2025-01-01','2025-01-09','2025-01-20','2025-02-17','2025-04-18','2025-05-26','2025-06-19','2025-07-04','2025-09-01','2025-11-27','2025-12-25',
   '2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25',
   '2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24',
   '2028-01-17','2028-02-21','2028-04-14','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25'
  ]::date[]);
$function$;
do $$
begin
 if private.portfolio_us_session('2025-01-10') is distinct from date '2025-01-08'
  or private.portfolio_us_session('2024-12-26') is distinct from date '2024-12-24'
  or private.portfolio_us_session('2026-12-20') is distinct from date '2026-12-18'
  or private.portfolio_us_session('2029-01-02') is not null then raise exception 'US calendar check failed'; end if;
end $$;

create table quantpath_ops.stock_quote_checks(
 checked_at timestamptz not null, target_session date not null, symbol text not null,
 first_required date not null, required_sessions integer not null check(required_sessions>0),
 received_sessions integer not null check(received_sessions between 0 and required_sessions),
 has_close boolean not null, latest_session date, primary key(checked_at,symbol)
);
alter table quantpath_ops.stock_quote_checks enable row level security;
revoke all on quantpath_ops.stock_quote_checks from public, anon, authenticated;
create or replace function quantpath_ops.audit_stock_closes()
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 t timestamptz:=statement_timestamp();
 session_day date:=private.portfolio_us_session((t at time zone 'Asia/Taipei')::date);
 result jsonb;
begin
 if session_day is null then raise exception 'NYSE calendar expired'; end if;
 with pool as materialized (select unnest(array['NVDA','MSFT','AMD','INTC','AVGO','MRVL','QCOM','MU','AMAT','LRCX','KLAC','TER','ON','MPWR','ADI','MCHP','AMZN','GOOGL','META','ORCL','IBM','DELL','HPE','SMCI','ANET','CSCO','VRT','ETN','NTAP','CDNS','SNPS','ADSK','PTC','CRM','NOW','PLTR','SNOW','ADBE','MDB','DDOG','PATH','AI','SOUN','CRWD','PANW','ZS','FTNT','EQIX','DLR','P']) as sym),
 calendar as materialized (
  select session_day-i dt from generate_series(0,1160) i
  where private.portfolio_us_session(session_day-i+1)=session_day-i
 ), required as materialized (
  select dt from calendar where dt>=(session_day-interval '3 years')::date
  union all (select dt from calendar where dt<(session_day-interval '3 years')::date order by dt desc limit 20)
 ), prices as (
  select p.symbol,p.session_date from private.portfolio_market_closes p join required r on p.session_date=r.dt
  where p.market='US' and p.source='market-data-commercial' and p.received_at<=t and p.close>0
  group by p.symbol,p.session_date
 )
 insert into quantpath_ops.stock_quote_checks
 select t,session_day,pool.sym,(select min(dt) from required),(select count(*) from required),count(p.session_date),
  coalesce(bool_or(p.session_date=session_day),false),max(p.session_date)
 from pool left join prices p on p.symbol=pool.sym group by pool.sym;
 select jsonb_build_object('checkedAt',t,'session',session_day,'universe',count(*),'firstRequired',min(first_required),
  'matched',count(*) filter(where has_close),'sessions',min(required_sessions),
  'rowsFound',sum(received_sessions),'historyComplete',count(*) filter(where received_sessions=required_sessions),
  'status',case when count(*)=50 and bool_and(has_close and received_sessions=required_sessions) then 'covered'
    when sum(received_sessions)=0 then 'no-prices' else 'partial' end)
 into result from quantpath_ops.stock_quote_checks where checked_at=t;
 if (result->>'universe')::int<>50 or (result->>'sessions')::int<750 then raise exception 'incomplete audit'; end if;
 return result;
end $$;
revoke all on function quantpath_ops.audit_stock_closes() from public,anon,authenticated;
-- Take before/after readings around 09:35 UTC collection and the evidence freeze.
select cron.schedule('quantpath-stock-close-audit','28,52 2,9,10 * * *','select quantpath_ops.audit_stock_closes()');
