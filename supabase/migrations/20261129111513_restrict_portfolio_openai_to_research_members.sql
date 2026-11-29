-- The existing ownership policy still applies. Require an effective paid plan for all key rows.
begin;

create function private.has_portfolio_research_access()
 returns boolean language sql stable security invoker set search_path = '' as $$
 select exists (
  select 1 from public.memberships m
  where m.user_id = (select auth.uid())
   and m.plan in ('research', 'pro')
   and m.status in ('active', 'canceling')
   and m.period_start <= now() and now() < m.period_end
 );
$$;

revoke all on function private.has_portfolio_research_access() from public, anon, authenticated;
grant execute on function private.has_portfolio_research_access() to authenticated;

create policy paid_portfolio_openai_key_access on private.portfolio_openai_keys
 as restrictive for all to authenticated
 using ((select private.has_portfolio_research_access()))
 with check ((select private.has_portfolio_research_access()));

commit;
