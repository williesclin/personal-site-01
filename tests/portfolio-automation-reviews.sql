-- Run against a disposable project after the member edition and automation migrations.
begin;

insert into auth.users (id,email,email_confirmed_at) values
 ('e234a03a-ba49-45ca-8352-64ec64303a10','scheduled-review@example.invalid',now()),
 ('e234a03a-ba49-45ca-8352-64ec64303a11','unscheduled-review@example.invalid',now());
insert into public.memberships (user_id,plan,status,period_start,period_end)
select id,'research','active',now()-interval '1 day',now()+interval '1 day' from auth.users
where id in ('e234a03a-ba49-45ca-8352-64ec64303a10','e234a03a-ba49-45ca-8352-64ec64303a11');
insert into private.portfolio_positions(user_id,account,market,symbol,quantity,unit_cost) values
 ('e234a03a-ba49-45ca-8352-64ec64303a10','Test','US','NVDA',2,1),
 ('e234a03a-ba49-45ca-8352-64ec64303a11','Test','TW','0050',2,1);

-- Reviews saved before the evidence policy still show their verified-at-the-time status.
insert into private.portfolio_research_editions(user_id,day,holdings) values
 ('e234a03a-ba49-45ca-8352-64ec64303a10',(now() at time zone 'Asia/Taipei')::date-1,'[{"market":"US","symbol":"NVDA"}]');
insert into private.portfolio_research_edition_reviews(user_id,day,market,symbol,slot) values
 ('e234a03a-ba49-45ca-8352-64ec64303a10',(now() at time zone 'Asia/Taipei')::date-1,'US','NVDA',1);
insert into private.portfolio_member_reviews(user_id,market,symbol,locale,saved_at,review) values
 ('e234a03a-ba49-45ca-8352-64ec64303a10','US','NVDA','en',
  ((now() at time zone 'Asia/Taipei')::date::timestamp at time zone 'Asia/Taipei')-interval '1 hour',
  jsonb_build_object('status','web-reviewed','mode','scheduled','asOf',(now() at time zone 'Asia/Taipei')::date-1,
   'stance','mixed','findings','Prior scheduled fixture','sources','[{"title":"Legacy disclosed evidence","url":"https://example.com/release"}]'::jsonb));

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"e234a03a-ba49-45ca-8352-64ec64303a10","role":"authenticated"}',true);
do $$
declare historical jsonb := public.portfolio_research_edition_with_availability((now() at time zone 'Asia/Taipei')::date-1);
begin
 if historical#>>'{counts,completedReviews}'<>'1' or historical#>>'{reviews,0,stage}'<>'complete' then
  raise exception 'A legacy review lost its historical completion: %',historical;
 end if;
 begin
  perform private.portfolio_automation_review_scope('scheduled-review@example.invalid',true);
  raise exception 'Authenticated user called private automation scope';
 exception when insufficient_privilege then null; end;
 begin
  perform private.record_portfolio_automation_review('unscheduled-review@example.invalid',
   (clock_timestamp() at time zone 'Asia/Taipei')::date,'TW','0050','mixed','Findings','Risk','[]');
  raise exception 'Authenticated user called private automation writer';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

do $$
declare
 today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
 who text := 'scheduled-review@example.invalid';
 primary_source jsonb := jsonb_build_array(jsonb_build_object(
  'title','Filed results','url','https://www.sec.gov/Archives/edgar/data/1045810/000104581026000012/release.htm','date',(today-5)::text));
 misleading_source jsonb := jsonb_build_array(jsonb_build_object(
  'title','Unconfirmed results','url','https://www.sec.gov.example.com/Archives/edgar/data/1045810/000104581026000012/release.htm',
  'date',(today-5)::text));
 wrong_issuer_source jsonb := jsonb_build_array(jsonb_build_object(
  'title','Another listing','url','https://www.sec.gov/Archives/edgar/data/789019/000078901926000012/release.htm',
  'date',(today-5)::text));
 result jsonb;
 first_save text;
begin
 result := private.portfolio_automation_review_scope(who,true);
 if result->>'assigned'<>'1' or result->>'completed'<>'0' or result#>>'{worklist,0,symbol}'<>'NVDA'
  or result#>>'{worklist,0,stage}'<>'scheduled'
  or result#>>'{reports,stock,required}'<>'5' or result ? 'user_id' then
  raise exception 'Unexpected starting automation scope: %',result;
 end if;

 begin
  perform private.record_portfolio_automation_review(who,today-1,'US','NVDA','mixed','Findings','Risk',primary_source);
  raise exception 'An earlier review date was accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform private.record_portfolio_automation_review(who,today,'TW','0050','mixed','Findings','Risk',primary_source);
  raise exception 'Another account’s position was accepted';
 exception when invalid_parameter_value then null; end;
 begin
  perform private.record_portfolio_automation_review(who,today,'US','NVDA','mixed','Findings','Risk','[]');
  raise exception 'A review without evidence was accepted';
 exception when invalid_parameter_value then null; end;

 result := private.record_portfolio_automation_review(who,today,'US','NVDA','mixed','Findings','Risk',misleading_source);
 if result->>'status'<>'awaiting-evidence' then raise exception 'A lookalike host was accepted'; end if;
 result := private.record_portfolio_automation_review(who,today,'US','NVDA','mixed','Findings','Risk',wrong_issuer_source);
 if result->>'status'<>'awaiting-evidence' then raise exception 'A different issuer was accepted'; end if;
 result := private.portfolio_automation_review_scope(who,false);
 if result->>'completed'<>'0' or result#>>'{worklist,0,stage}'<>'awaiting-evidence'
  or result#>>'{worklist,0,attemptedAt}' is null then raise exception 'Verified evidence gap not visible'; end if;

 insert into private.portfolio_member_reviews(user_id,market,symbol,locale,review) values (
  'e234a03a-ba49-45ca-8352-64ec64303a10','US','NVDA','en',jsonb_build_object(
   'status','web-reviewed','mode','scheduled','asOf',today,'stance','mixed','findings','Fixture without verification receipt','sources',primary_source));
 result := private.portfolio_automation_review_scope(who,false);
 if result->>'completed'<>'0' then raise exception 'A claimed scheduled review bypassed readback verification'; end if;

 result := private.portfolio_automation_review_attempt(who,today,'US','NVDA','failed');
 if result->>'status'<>'failed' then raise exception 'Temporary failure could not be recorded'; end if;
 result := private.record_portfolio_automation_review(who,today,'US','NVDA','mixed',
  'The filed result needs to be read in context.', 'Review the next earnings release.', primary_source);
 first_save := result->>'savedAt';
 if result->>'status'<>'saved' or first_save is null then raise exception 'Write lacked readback'; end if;
 result := private.record_portfolio_automation_review(who,today,'US','NVDA','mixed',
  'The retry does not replace the first summary.', 'Review the next earnings release.', primary_source);
 if result->>'status'<>'already-reviewed' or result->>'savedAt' is distinct from first_save then
  raise exception 'Retry wrote a duplicate review';
 end if;
 result := private.portfolio_automation_review_scope(who,false);
 if result->>'completed'<>'1' or result#>>'{worklist,0,status}'<>'complete'
  or result#>>'{worklist,0,savedAt}' is distinct from first_save then raise exception 'Review not visible on readback'; end if;
 result := private.portfolio_automation_review_attempt(who,today,'US','NVDA','failed');
 if result->>'status'<>'already-reviewed' then raise exception 'A later failure replaced a completed review'; end if;
end $$;

rollback;
