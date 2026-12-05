-- Run on a disposable database after migrations.
begin;

insert into collector_internal.credentials(scope,token_digest)
 values ('official-news',sha256(convert_to(repeat('a',64),'UTF8'))),
        ('shared-valuation',sha256(convert_to(repeat('b',64),'UTF8')));

select set_config('qpl_test.slot',to_char((date_trunc('hour',now())-interval '53 minutes') at time zone 'UTC',
 'YYYY-MM-DD"T"HH24:MI:00.000"Z"'),true);
select set_config('qpl_test.day',to_char(now() at time zone 'Asia/Taipei','YYYY-MM-DD'),true);

insert into private.official_company_news_receipts(source_id,scheduled_at,checked_at,status,event_count)
 values ('sec-0001045810',current_setting('qpl_test.slot')::timestamptz,now(),'ok',0);
insert into private.portfolio_valuation_reports(day,market,symbol,report)
 values (current_setting('qpl_test.day')::date,'US','TEST','{"status":"insufficient"}');

set local role anon;
do $$
 declare
  listing jsonb := '{"market":"US","symbol":"TEST"}';
  request jsonb := jsonb_build_object('p_day',current_setting('qpl_test.day'),'p_listings',
    jsonb_build_array(listing,'{"market":"TW","symbol":"2330"}'::jsonb));
  slot_request jsonb := jsonb_build_object('p_scheduled_at',current_setting('qpl_test.slot'),'p_shard',0);
  receipt jsonb;
 begin
  begin
   perform public.qpl_collection_rpc('read_official_news_collection_receipt',slot_request);
   raise exception 'Missing token accepted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.headers',jsonb_build_object('x-qpl-collection-token',repeat('a',64))::text,true);
  receipt:=public.qpl_collection_rpc('read_official_news_collection_receipt',slot_request);
  if receipt->>'sourcesStored'<>'1' or receipt->>'sourcesSucceeded'<>'1' then
   raise exception 'Official slot receipt was not independently read back';
  end if;
  begin
   perform public.qpl_collection_rpc('portfolio_valuation_readback',request);
   raise exception 'News token can access valuation';
  exception when insufficient_privilege then null; end;
  begin
   perform public.qpl_collection_rpc('read_official_news_collection_receipt',slot_request||'{"p_shard":1}'::jsonb);
   raise exception 'Wrong shard accepted';
  exception when invalid_parameter_value then null; end;
  perform set_config('request.headers',jsonb_build_object('x-qpl-collection-token',repeat('b',64))::text,true);
  receipt:=public.qpl_collection_rpc('portfolio_valuation_readback',request);
  if receipt->>'stored'<>'1' or receipt->>'insufficient'<>'1' or receipt->>'usable'<>'0'
   or receipt->'missingListings'<>'[{"market":"TW","symbol":"2330"}]'::jsonb then
   raise exception 'Valuation readback counted a missing or insufficient listing as usable';
  end if;
  begin
   perform public.qpl_collection_rpc('read_official_news_collection_receipt',slot_request);
   raise exception 'Valuation token can access news';
  exception when insufficient_privilege then null; end;
  begin
   perform public.qpl_collection_rpc('portfolio_valuation_readback',request||jsonb_build_object('p_listings',jsonb_build_array(listing,listing)));
   raise exception 'Duplicate listing accepted';
  exception when invalid_parameter_value then null; end;
  begin
   perform public.portfolio_valuation_readback(current_setting('qpl_test.day')::date,jsonb_build_array(listing));
   raise exception 'Anon can bypass the capability';
  exception when insufficient_privilege then null; end;
  begin
   perform 1 from collector_internal.credentials;
   raise exception 'Anon can read the credential table';
  exception when insufficient_privilege then null; end;
 end;
$$;

rollback;
