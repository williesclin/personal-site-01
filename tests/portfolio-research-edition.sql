-- Run on a disposable member database. Fixtures and releases roll back.
begin;

insert into auth.users (id,email,email_confirmed_at) values
 ('262c6143-594b-4b3e-8eb8-be2b801c0711','research-edition-owner@example.invalid',now()),
 ('262c6143-594b-4b3e-8eb8-be2b801c0712','research-edition-other@example.invalid',now()),
 ('262c6143-594b-4b3e-8eb8-be2b801c0713','research-edition-admin@example.invalid',now()),
 ('262c6143-594b-4b3e-8eb8-be2b801c0714','research-edition-free@example.invalid',now()),
 ('262c6143-594b-4b3e-8eb8-be2b801c0715','research-edition-unverified@example.invalid',null);
update public.profiles set role='admin'
where id in ('262c6143-594b-4b3e-8eb8-be2b801c0713','262c6143-594b-4b3e-8eb8-be2b801c0715');

insert into public.memberships (user_id,plan,status,period_start,period_end)
select id,'research','active',now()-interval '1 day',now()+interval '1 day' from auth.users
where id in ('262c6143-594b-4b3e-8eb8-be2b801c0711','262c6143-594b-4b3e-8eb8-be2b801c0712');

insert into private.portfolio_positions (user_id,account,market,symbol,quantity,unit_cost)
select '262c6143-594b-4b3e-8eb8-be2b801c0711',account,market,symbol,2,111 from (
 values ('Broker A','TW','006208'),('Broker B','TW','006208'),('Broker A','US','AAA'),
 ('Broker A','US','BBB'),('Broker A','US','CCC'),('Broker A','US','DDD'),
 ('Broker A','US','EEE'),('Broker A','US','FFF')
) p(account,market,symbol);
insert into private.portfolio_positions (user_id,account,market,symbol,quantity,unit_cost)
values ('262c6143-594b-4b3e-8eb8-be2b801c0712','Broker C','US','QQQ',3,222);

-- Yesterday's five picks are older than each of today's remaining picks. Test
-- that the next selection includes every previously unselected eligible holding.
insert into private.portfolio_research_editions (user_id,day,holdings)
values ('262c6143-594b-4b3e-8eb8-be2b801c0711',(now() at time zone 'Asia/Taipei')::date-1,
 '[{"market":"US","symbol":"AAA"}]'::jsonb);
insert into private.portfolio_research_edition_reviews (user_id,day,market,symbol,slot)
select '262c6143-594b-4b3e-8eb8-be2b801c0711',(now() at time zone 'Asia/Taipei')::date-1,'US',symbol,slot from (
 values ('AAA',1),('BBB',2),('CCC',3),('DDD',4),('EEE',5)
) p(symbol,slot);

create function pg_temp.edition_report(report_id text,kind text,market text,symbol text)
returns jsonb language sql as $$
 select jsonb_build_object('id',report_id,'kind',kind,'market',market,'symbol',symbol,
 'day',(now() at time zone 'Asia/Taipei')::date,'asOf',(now() at time zone 'Asia/Taipei')::date-1,
 'translations',jsonb_build_object('en',jsonb_build_object('title','Synthetic report '||report_id,
  'summary','Fixture evidence','nextCheck','Read the next filing','sections',jsonb_build_array(
   jsonb_build_object('title','Method','body','A test with a reported observation.')))),
 'sources','[{"title":"Synthetic filing","url":"https://example.com/evidence"}]'::jsonb)
$$;

set local role anon;
do $$ begin
 begin
  perform public.portfolio_research_edition();
  raise exception 'Anonymous edition read';
 exception when insufficient_privilege then null; end;
 begin
  perform public.portfolio_research_edition_with_availability();
  raise exception 'Anonymous edition availability read';
 exception when insufficient_privilege then null; end;
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"262c6143-594b-4b3e-8eb8-be2b801c0714","role":"authenticated"}',true);
do $$ begin
 begin
  perform public.portfolio_research_edition(null,true);
  raise exception 'Non-entitled member prepared an edition';
 exception when insufficient_privilege then null; end;
 begin
  perform public.portfolio_research_edition_with_availability(null,true);
  raise exception 'Non-entitled member prepared an edition with availability';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims','{"sub":"262c6143-594b-4b3e-8eb8-be2b801c0715","role":"authenticated"}',true);
do $$ begin
 begin
  perform public.admin_publish_portfolio_research_edition_reports(
   jsonb_build_array(pg_temp.edition_report('research-edition-admin-invalid','stock','US','NEW')));
  raise exception 'Unverified admin approved a report';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims','{"sub":"262c6143-594b-4b3e-8eb8-be2b801c0713","role":"authenticated"}',true);
do $$
 declare
  report jsonb := pg_temp.edition_report('research-edition-test-initial','stock','US','NEW');
 begin
  report := jsonb_set(report,'{translations,en,comparison}',
   '{"title":"Same-basis comparison","unit":"%","caption":"Fixture values","labels":["Earlier","Later"]}'::jsonb)
   || '{"comparisonValues":[5,7]}'::jsonb;
  if public.admin_publish_portfolio_research_edition_reports(jsonb_build_array(report))->>'inserted'<>'1'
   or public.admin_publish_portfolio_research_edition_reports(jsonb_build_array(report))->>'inserted'<>'0' then
   raise exception 'Admin approval idempotency failed';
  end if;
  begin
   perform public.admin_publish_portfolio_research_edition_reports(jsonb_build_array(report||'{"symbol":"OTHER"}'));
   raise exception 'Conflicting report ID overwrote original';
  exception when unique_violation then null; end;
  begin
   perform public.admin_publish_portfolio_research_edition_reports(jsonb_build_array(report||'{"sources":[]}'));
   raise exception 'An evidence-free report was accepted';
  exception when invalid_parameter_value then null; end;
  begin
   perform public.admin_publish_portfolio_research_edition_reports(jsonb_build_array(report||'{"comparisonValues":[5,7,9]}'));
   raise exception 'Mismatched comparison values and labels were accepted';
  exception when invalid_parameter_value then null; end;
 end;
$$;

select set_config('request.jwt.claims','{"sub":"262c6143-594b-4b3e-8eb8-be2b801c0711","role":"authenticated"}',true);
do $$
 declare
  d date := (now() at time zone 'Asia/Taipei')::date;
  first_result jsonb;
  latest jsonb;
 begin
  begin
   perform public.admin_publish_portfolio_research_edition_reports(
    jsonb_build_array(pg_temp.edition_report('research-edition-non-admin','stock','US','NEW')));
   raise exception 'Member published a report';
  exception when insufficient_privilege then null; end;
  begin
   perform public.portfolio_publish_research_edition_reports(
    jsonb_build_array(pg_temp.edition_report('research-edition-non-admin','stock','US','NEW')));
   raise exception 'Untrusted direct report ingestion';
  exception when insufficient_privilege then null; end;

  if public.portfolio_research_edition_with_availability() is distinct from public.portfolio_research_edition()
    or public.portfolio_research_edition()->>'status' is distinct from 'not-created'
    or public.portfolio_research_edition(d-2,true)->>'status' is distinct from 'not-created'
    or public.portfolio_research_edition(d-1,true)#>>'{reviews,0,symbol}' is distinct from 'AAA' then
   raise exception 'A read created a snapshot or changed history';
  end if;
  first_result := public.portfolio_research_edition_with_availability(d,true,'ja');
  if first_result->>'status' is distinct from 'ready' or first_result->>'holdingsCount' is distinct from '7'
   or first_result#>>'{counts,reviews}' is distinct from '5'
   or first_result#>>'{counts,completedReviews}' is distinct from '0'
   or first_result#>>'{counts,stock}' is distinct from '1' or first_result#>>'{counts,fund}' is distinct from '0'
   or first_result#>'{availability,stock}' is distinct from '{"published":1,"excludedHoldings":0}'::jsonb
   or first_result#>'{availability,fund}' is distinct from '{"published":0,"excludedHoldings":0}'::jsonb
   or first_result#>>'{research,0,locale}' is distinct from 'en'
   or first_result#>'{research,0,payload,comparisonValues}' is distinct from '[5,7]'::jsonb
   or not (first_result#>'{reviews,0}' @> '{"market":"TW","symbol":"006208"}'::jsonb
           or first_result#>'{reviews,1}' @> '{"market":"TW","symbol":"006208"}'::jsonb)
   or not (first_result#>'{reviews,0}' @> '{"market":"US","symbol":"FFF"}'::jsonb
           or first_result#>'{reviews,1}' @> '{"market":"US","symbol":"FFF"}'::jsonb) then
   raise exception 'First rotation, fallback locale or honest gaps failed';
  end if;
  if first_result is distinct from public.portfolio_research_edition_with_availability(d,true,'ja') then
   raise exception 'Same-day retry changed the snapshot';
  end if;

  -- Source-backed, saved Today review on exactly the matched Taiwan listing.
  perform public.portfolio_save_member_review('TW','006208','zh-hant',
   jsonb_build_object('status','web-reviewed','asOf',d,'stance','monitor','findings','Verified filing',
    'risk','Check next quarter','sources','[{"title":"Filing","url":"https://example.com/filing"}]'::jsonb));
  perform public.portfolio_save_member_review('US','FFF','zh-hant',
   jsonb_build_object('status','web-reviewed','asOf',d,'stance','insufficient','findings','Not ready','sources','[]'::jsonb));
  latest := public.portfolio_research_edition(d,false,'ja');
  if latest#>>'{counts,completedReviews}' is distinct from '1'
    or not exists (select 1 from jsonb_array_elements(latest->'reviews') r
     where r @> '{"market":"TW","symbol":"006208","status":"complete","review":{"locale":"zh-hant"}}') then
   raise exception 'Saved review status/market/language evidence is wrong';
  end if;
  begin
   perform 1 from private.portfolio_research_editions;
   raise exception 'Unfiltered table read succeeded';
  exception when insufficient_privilege then null; end;
 end;
$$;

set local role service_role;
do $$
 declare
  received jsonb;
 begin
  received := public.portfolio_publish_research_edition_reports((
   select jsonb_agg(pg_temp.edition_report(report_id,kind,market,symbol)) from (
    values ('research-edition-stock-held','stock','US','AAA'),('research-edition-stock-2','stock','US','NEW2'),
    ('research-edition-stock-3','stock','US','NEW3'),('research-edition-stock-4','stock','US','NEW4'),
    ('research-edition-stock-5','stock','US','NEW5'),('research-edition-stock-6','stock','US','NEW6'),
    ('research-edition-fund-held','fund','TW','006208'),('research-edition-fund-0-other-market','fund','US','006208'),
    ('research-edition-fund-2','fund','US','FUND2'),('research-edition-fund-3','fund','US','FUND3'),
    ('research-edition-fund-4','fund','US','FUND4'),('research-edition-market-1','market',null,null),
    ('research-edition-market-2','market','GLOBAL',null),('research-edition-market-3','market','TW',null)
   ) fixtures(report_id,kind,market,symbol)
  ));
  if received->>'inserted' is distinct from '14' then raise exception 'Trusted publication failed'; end if;
 end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"262c6143-594b-4b3e-8eb8-be2b801c0711","role":"authenticated"}',true);
do $$
 declare before_refresh jsonb := public.portfolio_research_edition_with_availability();
 declare result jsonb := public.portfolio_research_edition_with_availability(null,true);
 begin
  if before_refresh#>>'{counts,stock}' is distinct from '1'
   or before_refresh#>'{availability,stock}' is distinct from '{"published":7,"excludedHoldings":1}'::jsonb
   or before_refresh->'availability' is distinct from result->'availability'
   or result#>'{availability,fund}' is distinct from '{"published":5,"excludedHoldings":1}'::jsonb
   or result#>'{availability,market}' is distinct from '{"published":3,"excludedHoldings":0}'::jsonb
   or result->'counts' <> '{"reviews":5,"completedReviews":1,"stock":5,"fund":3,"market":2}'::jsonb
   or result#>>'{research,0,id}' is distinct from 'research-edition-test-initial'
   or exists (select 1 from jsonb_array_elements(result->'research') r
    where r->>'id' in ('research-edition-stock-held','research-edition-fund-held'))
   or not exists (select 1 from jsonb_array_elements(result->'research') r
    where r->>'id'='research-edition-fund-0-other-market')
   or result is distinct from public.portfolio_research_edition_with_availability(null,true) then
   raise exception 'Fixed report quotas, same-day append, exact-market join or stable retry failed';
  end if;
 end;
$$;

select set_config('request.jwt.claims','{"sub":"262c6143-594b-4b3e-8eb8-be2b801c0712","role":"authenticated"}',true);
do $$
 declare d date := (now() at time zone 'Asia/Taipei')::date;
 declare result jsonb := public.portfolio_research_edition_with_availability(d,true);
 begin
  if public.portfolio_research_edition(d-1) ->>'status' is distinct from 'not-created'
   or result->>'holdingsCount' is distinct from '1'
   or result#>>'{counts,reviews}' is distinct from '1'
   or result#>>'{reviews,0,symbol}' is distinct from 'QQQ'
   or result#>'{availability,stock}' is distinct from '{"published":7,"excludedHoldings":0}'::jsonb
   or result#>'{availability,fund}' is distinct from '{"published":5,"excludedHoldings":0}'::jsonb
   or result#>>'{counts,completedReviews}' is distinct from '0' then
   raise exception 'Independent account/historical isolation failed';
  end if;
 end;
$$;
rollback;
