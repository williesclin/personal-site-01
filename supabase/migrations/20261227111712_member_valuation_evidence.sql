-- The browser cannot supply a user id, a date or a list of securities.
-- The grant on the private helper is for the invoker wrapper, not table access.
create or replace function private.qpl_member_desk() returns json
language sql stable security definer set search_path = '' as $desk$
with member as materialized (
 select u.id,(now() at time zone 'Asia/Taipei')::date as today
 from auth.users u
 join public.profiles p on p.id=u.id
 join public.memberships m on m.user_id=u.id
 where u.id=(select auth.uid()) and u.deleted_at is null and p.verified
   and private.verified_member() and private.has_portfolio_research_access() and m.plan='pro'
),
current_lots as (
 select p.market,p.symbol,sum(p.quantity) as quantity,
  case when count(p.unit_cost)=count(*) then sum(p.quantity*p.unit_cost)/sum(p.quantity) end as "unitCost"
 from member m join private.portfolio_positions p on p.user_id=m.id
 where p.quantity>0 group by p.market,p.symbol
), historical as (
 select d.day,'US' as market,d.symbol,sum(d.quantity) as quantity from member m
 join private.portfolio_daily_positions d on d.user_id=m.id
 where d.day between m.today-6 and m.today-1 and d.quantity>0 group by d.day,d.symbol
), mine as (
 select v.day,v.market,v.symbol,v.report as r,v.saved_at from private.portfolio_member_valuations v join member m on m.id=v.user_id where v.day between m.today-6 and m.today
), compact as (
 select day,market,symbol,saved_at,
 jsonb_build_array(market,symbol,r->>'method',r->>'status',r->>'currency',r->>'asOf',r->>'marketSession',r#>>'{quote,sessionDate}',r#>'{quote,price}',
 r#>'{scenarios,bear}',r#>'{scenarios,base}',r#>'{scenarios,bull}',r#>'{levels,firstBuy}',r#>'{levels,add}',r#>'{levels,deepBuy}',r#>'{levels,trim}',r#>'{levels,trimUpper}',r#>'{levels,reentry}',
 r->>'filingDate',(select jsonb_agg(m->>'key') from jsonb_array_elements(r->'missingDetails') m),r#>'{assumptions,multiples,base}',r#>'{assumptions,growthRates,base}',r->>'financialPeriod',
 (select e->>'url' from jsonb_array_elements(r->'evidence') e where e->>'kind' in ('filing','issuer') order by (e->>'kind'='filing') desc limit 1),
 r#>'{assumptions,baseEps}',
 (select jsonb_object_agg(i->>'key',i->'value') from jsonb_array_elements(r->'inputs') i
  where i->>'key' in ('eps','growth','cashFlow','fcf','operatingCashFlow','capitalExpenditure','normalizedEps')),
 r#>'{assumptions,growthRates,bear}',r#>'{assumptions,multiples,bear}'
 ) as item from mine
), summaries as (
 select day,private.portfolio_us_session(day) us,max(item->>6) filter(where market='TW' and item->>6=item->>7) tw,max(saved_at) as saved, count(*) as n,json_agg(item order by market,symbol) as items from compact group by day
), watched as (
 select distinct jsonb_array_elements_text(r.payload->'watchlist') as symbol
 from member m join public.research_state r on r.user_id=m.id
), coverage as (
 select c.symbol,c.market,json_agg(c.day order by c.day) as dates,
  to_char(max(c.last_success_at) at time zone 'Asia/Taipei','YYYY-MM-DD HH24:MI') as last
 from member m cross join watched w join private.official_news_daily_listing_checks c on w.symbol=c.symbol
 where c.day between m.today-27 and m.today and c.scope='official-filings'
 and c.last_success_at is not null and c.sources_expected>0 and c.sources_succeeded=c.sources_expected
 group by c.symbol,c.market
), events as (
 select e.event_id as id, array(select symbol from watched where symbol=any(e.symbols) order by symbol) as symbols,
 e.event->>'url' as url,coalesce(e.event#>>'{titles,zh}',e.event#>>'{titles,en}') as title,
 e.event->>'publishedOn' as original, (e.published_at at time zone 'Asia/Taipei')::date as day,
 to_char(e.first_seen_at at time zone 'Asia/Taipei','YYYY-MM-DD HH24:MI') as seen
 from member m cross join private.official_company_news_events e
 where e.symbols && array(select symbol from watched)
 and e.event->>'url' like 'https://www.sec.gov/Archives/edgar/%'
 and (e.published_at at time zone 'Asia/Taipei')::date between m.today-27 and m.today
), editions as (
 select e.day,to_char(e.captured_at at time zone 'Asia/Taipei','HH24:MI') as captured,
 (select count(*) from private.portfolio_research_edition_selections t where t.user_id=m.id and t.day=e.day) as reports,
 count(s.symbol) as assigned,count(done.review_id) as complete,
 count(*) filter(where done.review_id is null and a.outcome='awaiting-evidence') as awaiting
 from member m join private.portfolio_research_editions e on e.user_id=m.id
 left join private.portfolio_research_edition_reviews s on s.user_id=m.id and s.day=e.day
 left join lateral private.completed_portfolio_edition_review(s.user_id,s.market,s.symbol,s.day) done on true
 left join private.portfolio_edition_review_attempts a on (a.user_id,a.day,a.market,a.symbol)=(s.user_id,s.day,s.market,s.symbol)
 where e.day between m.today-6 and m.today group by e.day,e.captured_at,m.id
)
select json_build_object(
 'today',m.today,'fetched',now(),
 'asOf',to_char(now() at time zone 'Asia/Taipei','YYYY-MM-DD HH24:MI'),
 'positions',coalesce((select json_agg(x order by market,symbol) from current_lots x),'[]'),
 'history',coalesce((select json_agg(x order by day desc,symbol) from historical x),'[]'),
 'batches',coalesce((select json_agg(x order by day desc) from summaries x),'[]'),
 'days',coalesce((select json_agg(x order by day desc) from editions x),'[]'),
 'watchlist',coalesce((select json_agg(symbol order by symbol) from watched),'[]'),
 'coverage',coalesce((select json_agg(x) from coverage x),'[]'),
 'events',coalesce((select json_agg(x order by day desc) from events x),'[]')
) from member m
$desk$;
revoke all on function private.qpl_member_desk() from public, anon, authenticated;
grant execute on function private.qpl_member_desk() to authenticated;
