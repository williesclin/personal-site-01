-- Run in a disposable database with the member research delivery migration.
begin;

insert into auth.users(id,email,email_confirmed_at) values
 ('dbd9893e-7fa9-4767-b43d-a8c3fa70ceaf','discovery-delivery@example.invalid',now());
insert into public.memberships(user_id,plan,status,period_start,period_end) values
 ('dbd9893e-7fa9-4767-b43d-a8c3fa70ceaf','research','active',now()-interval '1 day',now()+interval '1 day');
insert into private.portfolio_positions(user_id,account,market,symbol,quantity,unit_cost) values
 ('dbd9893e-7fa9-4767-b43d-a8c3fa70ceaf','Test','US','FUND1',1,10);

do $$
 declare
  owner uuid := 'dbd9893e-7fa9-4767-b43d-a8c3fa70ceaf';
  today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
  fixture jsonb;
  edition_counts jsonb;
 begin
  select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'market',market,'symbol',symbol,
   'day',today,'asOf',today-1,'translations',jsonb_build_object('en',jsonb_build_object('title',title,
    'summary','Evidence-based fixture','nextCheck','Read the next official release','sections',
    jsonb_build_array(jsonb_build_object('title','Data','body','Valid fixture research details.')))),
   'sources','[{"title":"Fixture source","url":"https://example.com/release"}]'::jsonb)) into fixture
  from (values
   ('delivery-stock-1','stock','US','AAA','First listing'),('delivery-stock-2','stock','US','AAA','Same listing alternate article'),
   ('delivery-stock-3','stock','US','BBB','Second listing'),('delivery-stock-4','stock','US','CCC','Third listing'),
   ('delivery-stock-5','stock','US','DDD','Fourth listing'),('delivery-stock-6','stock','US','EEE','Fifth listing'),
   ('delivery-fund-1','fund','US','FUND1','Held fund'),('delivery-fund-2','fund','TW','FUND1','Same symbol other market'),
   ('delivery-fund-3','fund','US','FUND2','Additional fund'),('delivery-fund-4','fund','US','FUND3','Third eligible fund'),
   ('delivery-market-1','market',null,null,'Inflation: monthly'),('delivery-market-2','market','GLOBAL',null,'Inflation monthly'),
   ('delivery-market-3','market','GLOBAL',null,'Yield curve spreads')
  ) reports(id,kind,market,symbol,title);
  perform public.portfolio_publish_research_edition_reports(fixture);

  insert into private.portfolio_research_editions(user_id,day,holdings) values
   (owner,today,'[]'),(owner,today-1,'[]');
  insert into private.portfolio_research_edition_selections(user_id,day,report_id,kind,slot)
  select owner,d,id,'stock',slot from (values (today,'delivery-stock-1',1),(today,'delivery-stock-2',2),
   (today-1,'delivery-stock-1',1),(today-1,'delivery-stock-2',2)) old(d,id,slot);

  edition_counts := private.run_portfolio_research_edition_batch();
  if edition_counts#>>'{readBack,stock}'<>'5' or edition_counts#>>'{readBack,fund}'<>'3'
   or edition_counts#>>'{readBack,market}'<>'2' or edition_counts#>>'{readBack,completedReviews}'<>'0' then
   raise exception 'Distinct listings and market subjects did not fill their lanes: %',edition_counts;
  end if;
  if exists (select 1 from private.portfolio_research_edition_selections s where s.user_id=owner and s.day=today
    and s.report_id in ('delivery-stock-2','delivery-fund-1','delivery-market-2'))
   or (select count(*) from private.portfolio_research_edition_selections s where s.user_id=owner and s.day=today-1)<>2 then
   raise exception 'The duplicate, held asset, or archived edition was reconciled incorrectly';
  end if;
 end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"dbd9893e-7fa9-4767-b43d-a8c3fa70ceaf","role":"authenticated"}',true);
do $$
 declare edition jsonb := public.portfolio_research_edition_with_availability();
 begin
  if edition#>'{availability,stock}'<>'{"published":5,"excludedHoldings":0}'::jsonb
   or edition#>'{availability,fund}'<>'{"published":4,"excludedHoldings":1}'::jsonb
   or edition#>'{availability,market}'<>'{"published":2,"excludedHoldings":0}'::jsonb
   or edition#>>'{reviews,0,stage}'<>'scheduled' or edition#>>'{reviews,0,status}'<>'pending' then
   raise exception 'Availability or review status diverged from the exact report slots: %',edition;
  end if;
  begin
   perform 1 from private.portfolio_edition_review_attempts;
   raise exception 'A member could read the internal verification receipts';
  exception when insufficient_privilege then null; end;
 end;
$$;
reset role;

rollback;
