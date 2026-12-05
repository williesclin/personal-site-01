begin;

-- Keep the edition contract and apply the same approved-report window and
-- exact market/symbol exclusion to aggregate availability.
create function private.member_report_availability(p_day date, p_prepare boolean, p_locale text)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  viewer uuid := auth.uid();
  edition jsonb;
  availability jsonb;
  target_day date;
 begin
  if viewer is null then raise insufficient_privilege; end if;
  edition := public.portfolio_research_edition(p_day, p_prepare, p_locale);
  if edition->>'status' is distinct from 'ready' then return edition; end if;
  target_day := (edition->>'day')::date;

  with approved as (
   select r.kind,count(*) as published,count(*) filter (where exists (
    select 1 from jsonb_to_recordset(e.holdings) h(market text,symbol text)
    where (h.market,h.symbol)=(r.market,r.symbol)
   )) as excluded_holdings
   from private.portfolio_research_edition_reports r
   join private.portfolio_research_editions e on e.day=r.edition_day and e.user_id=viewer
   where r.edition_day=target_day
    and r.published_at>=target_day::timestamp at time zone 'Asia/Taipei'
    and r.published_at<(target_day+1)::timestamp at time zone 'Asia/Taipei'
   group by r.kind
  )
  select jsonb_object_agg(k.kind,jsonb_build_object('published',coalesce(a.published,0),
   'excludedHoldings',coalesce(a.excluded_holdings,0)))
   into availability
   from (values ('stock'),('fund'),('market')) k(kind) left join approved a on a.kind=k.kind;
  return edition||jsonb_build_object('availability',availability);
 end;
$$;

create function public.portfolio_research_edition_with_availability(
 p_day date default null, p_prepare boolean default false, p_locale text default 'zh-hant'
)
 returns jsonb language sql security invoker set search_path = '' as $$
 select private.member_report_availability(p_day,p_prepare,p_locale)
$$;

revoke all on function private.member_report_availability(date,boolean,text),
 public.portfolio_research_edition_with_availability(date,boolean,text) from public,anon,authenticated,service_role;
grant execute on function private.member_report_availability(date,boolean,text),
 public.portfolio_research_edition_with_availability(date,boolean,text) to authenticated;

commit;
