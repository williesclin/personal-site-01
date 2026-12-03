-- Run on a disposable member database with both news migrations installed.
begin;

insert into auth.users (id,email,email_confirmed_at) values
 ('c213a1eb-281b-445f-9f7f-0374cc07f001','editorial-admin-test@example.invalid',now()),
 ('c213a1eb-281b-445f-9f7f-0374cc07f002','editorial-member-test@example.invalid',now()),
 ('c213a1eb-281b-445f-9f7f-0374cc07f003','editorial-unverified-test@example.invalid',null);
update public.profiles set role='admin'
where id in ('c213a1eb-281b-445f-9f7f-0374cc07f001','c213a1eb-281b-445f-9f7f-0374cc07f003');

set local role anon;
do $$
begin
  begin
    perform public.news_editorial_daily_status();
    raise exception 'Anonymous dashboard read succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(current_date, now(), '[]');
    raise exception 'Anonymous recording succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"c213a1eb-281b-445f-9f7f-0374cc07f002","role":"authenticated"}',true);
do $$
begin
  begin
    perform public.news_editorial_daily_status();
    raise exception 'Regular member dashboard read succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(current_date, now(), '[]');
    raise exception 'Regular member recording succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;
select set_config('request.jwt.claims','{"sub":"c213a1eb-281b-445f-9f7f-0374cc07f003","role":"authenticated"}',true);
do $$
begin
  begin
    perform public.news_editorial_daily_status();
    raise exception 'Unverified administrator read succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role service_role;
do $$
declare
  editorial_day date := (now() at time zone 'Asia/Taipei')::date;
  midnight timestamptz := editorial_day::timestamp at time zone 'Asia/Taipei';
  checked_at timestamptz := midnight + interval '2 minutes';
  source_at text := to_char((midnight + interval '1 minute') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
  checks jsonb := jsonb_build_array(
    jsonb_build_object('market','TW','symbol','2330','status','new-item','checkedAt',source_at),
    jsonb_build_object('market','US','symbol','TSM','status','next-confirmed','checkedAt',source_at),
    jsonb_build_object('market','US','symbol','NVDA','status','source-failed','checkedAt',source_at),
    jsonb_build_object('market','US','symbol','IVV','status','no-new-item','checkedAt',source_at)
  );
  outcome jsonb;
begin
  outcome := public.record_news_editorial_daily_receipt(editorial_day,checked_at,checks,7,0,0,'abcdef1');
  if outcome->>'status' is distinct from 'recorded' or outcome->>'checked' is distinct from '2'
     or outcome->>'listingsChecked' is distinct from '3' or outcome->>'listingsTotal' is distinct from '73'
     or outcome->>'issuers' is distinct from '72'
     or outcome->>'sourceFailures' is distinct from '1' or outcome->>'drafts' is distinct from '7' then
    raise exception 'Initial or aliased listing receipt did not match: %', outcome;
  end if;
  outcome := public.record_news_editorial_daily_receipt(editorial_day,checked_at,
    jsonb_build_array(checks->3,checks->1,checks->0,checks->2),7,0,0,'abcdef1');
  if outcome->>'status' is distinct from 'unchanged' then raise exception 'Exact retry did not deduplicate'; end if;

  begin
    perform public.record_news_editorial_daily_receipt(editorial_day,checked_at,checks,6,0,0,'abcdef1');
    raise exception 'Different same-timestamp result succeeded';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(editorial_day,checked_at,checks || jsonb_build_array(checks->0));
    raise exception 'Duplicate listing succeeded';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(editorial_day,checked_at,
      jsonb_build_array(checks->0 || '{"email":"person@example.invalid"}'));
    raise exception 'Arbitrary data succeeded';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(editorial_day,checked_at,
      jsonb_build_array(checks->0 || '{"market":"US"}'));
    raise exception 'Wrong listing market succeeded';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(editorial_day,checked_at,
      jsonb_build_array(checks->1 || '{"symbol":"XYZUNKNOWN"}'));
    raise exception 'Unknown listing succeeded';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.record_news_editorial_daily_receipt(editorial_day,checked_at,checks,0,1);
    raise exception 'Publication count without revision succeeded';
  exception when invalid_parameter_value then null;
  end;

  outcome := public.record_news_editorial_daily_receipt(editorial_day,checked_at + interval '1 minute',checks,5,1,1,'abcdef2');
  if outcome->>'status' is distinct from 'recorded' or outcome->>'published' is distinct from '1'
     or outcome->>'updates' is distinct from '1' then raise exception 'Newer correction failed'; end if;
  outcome := public.record_news_editorial_daily_receipt(editorial_day,checked_at,checks,7,0,0,'abcdef1');
  if outcome->>'status' is distinct from 'stale' or outcome->>'published' is distinct from '1' then
    raise exception 'Stale receipt overwrote newer data';
  end if;

  begin
    perform public.news_editorial_daily_status();
    raise exception 'Service-role dashboard read succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from private.news_editorial_daily_receipts;
    raise exception 'Service-role raw table read succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"c213a1eb-281b-445f-9f7f-0374cc07f001","role":"authenticated"}',true);
do $$
declare result jsonb := public.news_editorial_daily_status(1);
begin
  if jsonb_array_length(result) is distinct from 1 or result#>>'{0,revision}' is distinct from 'abcdef2'
     or jsonb_array_length(result#>'{0,checks}') is distinct from 4
     or result#>>'{0,checked}' is distinct from '2' or result#>>'{0,listingsChecked}' is distinct from '3' then
    raise exception 'Verified admin receipt or shape incorrect: %', result;
  end if;
  begin
    perform public.record_news_editorial_daily_receipt(current_date, now(), '[]');
    raise exception 'Administrator bypassed service-only recording';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from private.news_editorial_daily_receipts;
    raise exception 'Administrator bypassed the status function';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
rollback;
select 'PASS: editorial receipt validation, retry, and role isolation' as result;
