-- Run on a disposable member database. Fixtures roll back.
begin;

insert into auth.users (id,email,email_confirmed_at) values
 ('a36bf4dd-bbfd-4330-9471-8098dcfc0331','trade-history-owner@example.invalid',now()),
 ('a36bf4dd-bbfd-4330-9471-8098dcfc0332','trade-history-other@example.invalid',now()),
 ('a36bf4dd-bbfd-4330-9471-8098dcfc0333','trade-history-free@example.invalid',now());

insert into public.memberships (user_id,plan,status,period_start,period_end)
select id,'research','active',now()-interval '1 day',now()+interval '1 day'
from auth.users where id in ('a36bf4dd-bbfd-4330-9471-8098dcfc0331','a36bf4dd-bbfd-4330-9471-8098dcfc0332');

insert into private.portfolio_daily_runs (user_id,day,captured_at,origin)
select id,date '2025-01-06','2025-01-06 02:00:00+00','scheduled'
from auth.users where id in ('a36bf4dd-bbfd-4330-9471-8098dcfc0331','a36bf4dd-bbfd-4330-9471-8098dcfc0332');

insert into private.portfolio_daily_positions (user_id,day,account,symbol,quantity,state)
select user_id,day,'Test','TEST',1,'missing-price'
from private.portfolio_daily_runs where user_id in ('a36bf4dd-bbfd-4330-9471-8098dcfc0331','a36bf4dd-bbfd-4330-9471-8098dcfc0332');

insert into private.portfolio_daily_events
 (user_id,event_id,day,account,symbol,recorded_at,action,execution_date,execution_quantity,execution_price)
values
 ('a36bf4dd-bbfd-4330-9471-8098dcfc0331','a36bf4dd-bbfd-4330-9471-8098dcfc0341','2025-01-06','Test','TEST','2025-01-06 03:00:00+00','buy','2025-01-03',1,131.25),
 ('a36bf4dd-bbfd-4330-9471-8098dcfc0331','a36bf4dd-bbfd-4330-9471-8098dcfc0342','2025-01-06','Test','TEST','2025-01-06 03:00:00+00','watch',null,null,null),
 ('a36bf4dd-bbfd-4330-9471-8098dcfc0332','a36bf4dd-bbfd-4330-9471-8098dcfc0343','2025-01-06','Test','TEST','2025-01-06 03:00:00+00','sell','2025-01-03',1,212.75);

set local role anon;
do $$ begin
 begin
  perform public.portfolio_day_trade_fills('2025-01-03');
  raise exception 'Anonymous fills read';
 exception when insufficient_privilege then null; end;
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a36bf4dd-bbfd-4330-9471-8098dcfc0333","role":"authenticated"}',true);
do $$ begin
 begin
  perform public.portfolio_day_trade_fills('2025-01-03');
  raise exception 'Access by a non-entitled member';
 exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims','{"sub":"a36bf4dd-bbfd-4330-9471-8098dcfc0331","role":"authenticated"}',true);
do $$
 declare trades jsonb := public.portfolio_day_trade_fills('2025-01-03');
 begin
  if (public.portfolio_daily_history('2025-01-03')->>'day') is not null
   or jsonb_array_length(trades) <> 1
   or trades->0->>'event_id' <> 'a36bf4dd-bbfd-4330-9471-8098dcfc0341'
   or trades->0->>'execution_date' <> '2025-01-03'
   or (trades->0->>'recorded_at')::timestamptz is distinct from '2025-01-06 03:00:00+00'::timestamptz
   or (trades->0) ? 'user_id' then
   raise exception 'A fill should open by its execution date even without a holdings snapshot';
  end if;
  if public.portfolio_day_trade_fills('2025-01-06') <> '[]'::jsonb then
   raise exception 'A backdated fill should not reappear on its registration date';
  end if;
  begin
   perform public.portfolio_day_trade_fills((now() at time zone 'Asia/Taipei')::date+1);
   raise exception 'Future trade date accepted';
  exception when invalid_parameter_value then null; end;
 end;
$$;

select set_config('request.jwt.claims','{"sub":"a36bf4dd-bbfd-4330-9471-8098dcfc0332","role":"authenticated"}',true);
do $$
 declare trades jsonb := public.portfolio_day_trade_fills('2025-01-03');
 begin
  if jsonb_array_length(trades) <> 1 or trades->0->>'event_id' <> 'a36bf4dd-bbfd-4330-9471-8098dcfc0343' then
   raise exception 'A different member can only read their own fills';
  end if;
 end;
$$;

rollback;
