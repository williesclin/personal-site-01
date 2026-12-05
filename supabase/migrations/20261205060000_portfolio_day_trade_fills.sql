begin;

-- Match the month timeline's execution-date count, including fills entered later.
create function public.portfolio_day_trade_fills(p_day date)
 returns jsonb language plpgsql stable security invoker set search_path = '' as $$
 declare
  viewer uuid := auth.uid();
  result jsonb;
 begin
  if viewer is null or not private.verified_member() or not private.has_portfolio_research_access() then
   raise insufficient_privilege;
  end if;
  if p_day is null or p_day not between date '2000-01-01' and (now() at time zone 'Asia/Taipei')::date then
   raise invalid_parameter_value;
  end if;

  select coalesce(jsonb_agg(to_jsonb(fill) order by fill.recorded_at desc, fill.event_id), '[]'::jsonb)
   into result
   from (
    select e.event_id, e.account, e.symbol, e.recorded_at, e.action, e.note,
     e.execution_date, e.execution_quantity, e.execution_price
    from private.portfolio_daily_events e
    where e.user_id=viewer and e.execution_date=p_day and e.action in ('buy','sell')
   ) fill;
  return result;
 end;
$$;

revoke all on function public.portfolio_day_trade_fills(date) from public,anon,authenticated;
grant execute on function public.portfolio_day_trade_fills(date) to authenticated;

commit;
