-- Open the requested member's research snapshot before the U.S. session.
-- Keep Taipei date keys and the existing all-member snapshot as a fallback.
create or replace function private.portfolio_action_scope(p_email text)
 returns table(day date, universe jsonb, has_report boolean)
 language plpgsql security invoker set search_path = '' as $$
 declare
  research_day date := (now() at time zone 'Asia/Taipei')::date;
 begin
  if coalesce(btrim(p_email),'') = '' then raise invalid_parameter_value; end if;
  if now() >= ((research_day + time '04:00') at time zone 'America/New_York') then
   perform private.capture_portfolio_focus(p_email);
  end if;
  return query
   select f.day, f.universe, f.published_at is not null
   from private.portfolio_daily_focus f
   join auth.users u on u.id = f.user_id and u.email_confirmed_at is not null
   where lower(u.email) = lower(p_email) and f.day = research_day
    and exists (select 1 from public.memberships m where m.user_id = f.user_id and m.plan in ('research','pro')
     and m.status in ('active','canceling') and m.period_start <= now() and now() < m.period_end);
 end;
$$;
