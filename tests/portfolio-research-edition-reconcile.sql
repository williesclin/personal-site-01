-- Apply the daily-member-edition migration to a disposable database first.
begin;

insert into auth.users (id,email,email_confirmed_at) values
 ('2f0db53c-03d5-4f41-9834-bb198d4a6101','edition-reconcile-first@example.invalid',now()),
 ('2f0db53c-03d5-4f41-9834-bb198d4a6102','edition-reconcile-next@example.invalid',now()),
 ('2f0db53c-03d5-4f41-9834-bb198d4a6103','edition-reconcile-unverified@example.invalid',null),
 ('2f0db53c-03d5-4f41-9834-bb198d4a6104','edition-reconcile-expired@example.invalid',now());
insert into public.memberships (user_id,plan,status,period_start,period_end)
select id,'research',case when email like '%expired%' then 'expired' else 'active' end,
 now()-interval '1 day',now()+interval '1 day' from auth.users where email like 'edition-reconcile-%';

create function pg_temp.edition_reconcile_report(code text) returns jsonb language sql as $$
 select jsonb_build_object('id','reconcile-stock-'||lower(code),'kind','stock','market','US','symbol',code,
 'day',(now() at time zone 'Asia/Taipei')::date,'asOf',(now() at time zone 'Asia/Taipei')::date,
 'translations','{"en":{"title":"Synthetic report","summary":"Fixture only","nextCheck":"Read the next filing","sections":[{"title":"Method","body":"A model-free test of the publication schedule."}]}}'::jsonb,
 'sources','[{"title":"Fixture evidence","url":"https://example.com/evidence"}]'::jsonb)
$$;

select public.portfolio_publish_research_edition_reports((select jsonb_agg(pg_temp.edition_reconcile_report(code))
 from unnest(array['AAA','BBB','CCC','DDD','EEE']) code));

insert into private.portfolio_research_editions (user_id,day,holdings)
values ('2f0db53c-03d5-4f41-9834-bb198d4a6101',(now() at time zone 'Asia/Taipei')::date-1,
 '[{"market":"US","symbol":"ORIGINAL"}]'::jsonb);

do $$
 declare first jsonb;
 declare second jsonb;
 begin
  first := private.run_portfolio_research_edition_batch(1);
  second := private.run_portfolio_research_edition_batch(1);
  if first->>'eligibleMembers'<>'2' or first->>'attemptedMembers'<>'1' or first->>'readyMembers'<>'1'
   or first->>'status'<>'checked' or first#>>'{readBack,stock}'<>'5'
   or first#>>'{readBack,completedReviews}'<>'0' or second->>'readyMembers'<>'1'
   or (select count(*) from private.portfolio_research_editions where day=(now() at time zone 'Asia/Taipei')::date)<>2
   or (select run_count from private.portfolio_research_edition_batch_receipts)<>2 then
   raise exception 'Bounded background runs failed to create both editions before login: % / %',first,second;
  end if;
 end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"2f0db53c-03d5-4f41-9834-bb198d4a6101","role":"authenticated"}',true);
do $$
 declare before_import jsonb;
 declare after_import jsonb;
 begin
  begin
   perform private.run_portfolio_research_edition_batch();
   raise exception 'Member could call internal batch';
  exception when insufficient_privilege then null; end;
  begin
   perform private.reconcile_portfolio_research_edition(auth.uid(),(now() at time zone 'Asia/Taipei')::date);
   raise exception 'Member could call internal reconciliation';
  exception when insufficient_privilege then null; end;
  begin
   perform 1 from private.portfolio_research_edition_batch_receipts;
   raise exception 'Member could read internal receipts';
  exception when insufficient_privilege then null; end;

  before_import := public.portfolio_research_edition_with_availability();
  if before_import->>'holdingsCount'<>'0' or before_import#>>'{counts,stock}'<>'5' then
   raise exception 'Member could not read the pre-login edition';
  end if;
  perform public.change_member_portfolio((select jsonb_agg(jsonb_build_object('market','US','account','Audit',
   'symbol',code,'quantity',1,'unit_cost',10)) from unnest(array['AAA','HOLD1','HOLD2','HOLD3','HOLD4']) code));
  after_import := public.portfolio_research_edition_with_availability(null,true);
  if after_import->>'holdingsCount'<>'5' or after_import#>>'{counts,reviews}'<>'5'
   or after_import#>>'{counts,stock}'<>'4' or after_import#>>'{availability,stock,excludedHoldings}'<>'1'
   or exists (select 1 from jsonb_array_elements(after_import->'research') r where r->>'symbol'='AAA')
   or after_import is distinct from public.portfolio_research_edition_with_availability(null,true) then
   raise exception 'Import did not reconcile today or a retry changed the edition';
  end if;
  perform public.portfolio_save_member_review('US','AAA','en',jsonb_build_object('status','web-reviewed',
   'stance','monitor','asOf',(now() at time zone 'Asia/Taipei')::date,'findings','Saved evidence',
   'sources','[{"title":"Fixture evidence","url":"https://example.com/evidence"}]'::jsonb));
  perform public.portfolio_save_member_review('US','HOLD1','en',jsonb_build_object('status','web-reviewed',
   'stance','insufficient','asOf',(now() at time zone 'Asia/Taipei')::date,'findings','Still pending','sources','[]'::jsonb));
  perform public.change_member_portfolio((select jsonb_build_array(jsonb_build_object('market','US','account','Audit',
   'symbol','AAA','expected_revision',p.revision)) from private.portfolio_positions p
   where p.user_id=auth.uid() and p.symbol='AAA'),true);
  perform public.change_member_portfolio((select jsonb_build_array(jsonb_build_object('market','US','account','Audit',
   'symbol','HOLD1','expected_revision',p.revision)) from private.portfolio_positions p
   where p.user_id=auth.uid() and p.symbol='HOLD1'),true);
  perform public.change_member_portfolio('[{"market":"US","account":"Audit","symbol":"BBB","quantity":1,"unit_cost":10}]');
 end;
$$;

reset role;
select set_config('request.jwt.claims','',true);
select public.portfolio_publish_research_edition_reports(jsonb_build_array(pg_temp.edition_reconcile_report('FFF')));

do $$
 declare actual jsonb := private.run_portfolio_research_edition_batch();
 begin
  if actual#>>'{readBack,completedReviews}'<>'1'
   or actual#>>'{readBack,stock}'<>'10' or actual#>>'{readBack,reviewSlots}'<>'5'
   or actual->>'readyMembers'<>'2' or actual->>'failedMembers'<>'0'
   or actual is distinct from (select receipt from private.portfolio_research_edition_batch_receipts) then
   raise exception 'Stored readback receipt disagrees with the reconciled results: %',actual;
  end if;
  if (select holdings from private.portfolio_research_editions where day=(now() at time zone 'Asia/Taipei')::date-1)
   is distinct from '[{"market":"US","symbol":"ORIGINAL"}]'::jsonb then
   raise exception 'A background run changed a past edition';
  end if;
 end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"2f0db53c-03d5-4f41-9834-bb198d4a6101","role":"authenticated"}',true);
do $$
 declare reconciled jsonb := public.portfolio_research_edition_with_availability();
 begin
  if reconciled->>'holdingsCount'<>'4' or reconciled#>>'{counts,reviews}'<>'5'
   or reconciled#>>'{counts,completedReviews}'<>'1' or reconciled#>>'{counts,stock}'<>'5'
   or not exists (select 1 from jsonb_array_elements(reconciled->'reviews') r
    where r @> '{"market":"US","symbol":"AAA","status":"complete"}')
   or exists (select 1 from jsonb_array_elements(reconciled->'reviews') r where r->>'symbol'='HOLD1')
   or exists (select 1 from jsonb_array_elements(reconciled->'research') r where r->>'symbol'='BBB')
   or not exists (select 1 from jsonb_array_elements(reconciled->'research') r where r->>'symbol'='FFF')
   or reconciled is distinct from public.portfolio_research_edition_with_availability(null,true) then
   raise exception 'Readback lost the completed review, kept an ineligible slot or missed a late candidate: %',reconciled->'counts';
  end if;
 end;
$$;

rollback;
