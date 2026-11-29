-- Run on the member database. Synthetic users and changes are rolled back.
begin;
insert into auth.users (id,email,email_confirmed_at) values
 ('923fdb6b-3566-44ae-99f2-a1a8f5711241','portfolio-owner-test@example.invalid',now()),
 ('923fdb6b-3566-44ae-99f2-a1a8f5711242','portfolio-other-test@example.invalid',now()),
 ('923fdb6b-3566-44ae-99f2-a1a8f5711243','portfolio-unverified-test@example.invalid',null);
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"923fdb6b-3566-44ae-99f2-a1a8f5711241","role":"authenticated"}',true);
do $$
 declare
  holding jsonb := '{"account":"台灣券商 A","market":"TW","symbol":"0050","quantity":"120.5","unit_cost":"40","buy_at_or_below":"38"}';
  result jsonb;
  revision jsonb;
 begin
  result := public.change_member_portfolio(jsonb_build_array(holding));
  if result->>'status' is distinct from 'saved' or result#>>'{positions,0,symbol}' is distinct from '0050' then raise exception 'Create/read failed'; end if;
  if result->'positions'->0 ? 'user_id' then raise exception 'Identifier exposed'; end if;
  revision := result#>'{positions,0,revision}';
  result := public.change_member_portfolio(jsonb_build_array(holding));
  if result->>'status' is distinct from 'conflict' then raise exception 'Stale write accepted'; end if;
  result := public.change_member_portfolio(jsonb_build_array(holding || jsonb_build_object('expected_revision',revision,'quantity','122')));
  if result->>'status' is distinct from 'saved' or result#>>'{positions,0,quantity}' is distinct from '122' then raise exception 'Update failed'; end if;
  begin
   perform public.change_member_portfolio(jsonb_build_array(holding || '{"symbol":"2330"}',holding || '{"symbol":"0056","quantity":"-1"}'));
   raise exception 'Invalid batch accepted';
  exception when check_violation then null;
  end;
  if jsonb_array_length(public.member_portfolio()) <> 1 then raise exception 'Batch failed to roll back'; end if;
 end;
$$;
select set_config('request.jwt.claims','{"sub":"923fdb6b-3566-44ae-99f2-a1a8f5711242","role":"authenticated"}',true);
do $$ begin
 if public.member_portfolio() <> '[]'::jsonb or exists (select 1 from private.portfolio_positions) then raise exception 'Cross-account read'; end if;
 begin
  insert into private.portfolio_positions (user_id,account,market,symbol,quantity,unit_cost) values ('923fdb6b-3566-44ae-99f2-a1a8f5711241','Broker','US','IVV',1,1);
  raise exception 'Cross-account write';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claims','{"sub":"923fdb6b-3566-44ae-99f2-a1a8f5711243","role":"authenticated"}',true);
do $$ begin
 if public.member_portfolio() <> '[]'::jsonb then raise exception 'Unverified read'; end if;
 begin perform public.change_member_portfolio('[]'::jsonb); raise exception 'Unverified write'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"923fdb6b-3566-44ae-99f2-a1a8f5711241","role":"authenticated"}',true);
do $$ declare result jsonb; begin
 result := public.change_member_portfolio(jsonb_build_array(public.member_portfolio()->0 || jsonb_build_object('expected_revision',public.member_portfolio()->0->'revision')),true);
 if result->>'status' is distinct from 'saved' or result->'positions' is distinct from '[]'::jsonb then raise exception 'Remove failed'; end if;
end $$;
set local role anon;
do $$ begin
 begin perform public.member_portfolio(); raise exception 'Anonymous read'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: portfolio read, update, atomic batch, account isolation and removal' as result;
