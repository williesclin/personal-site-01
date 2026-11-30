-- Private, source-linked price research prepared in ChatGPT.
begin;

create table private.portfolio_chatgpt_ai_research (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 symbol text not null check (symbol ~ '^[A-Z][A-Z0-9.-]{0,11}$'),
 session_date date not null,
 price jsonb not null,
 sources jsonb not null,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key (user_id,day,symbol)
);
alter table private.portfolio_chatgpt_ai_research enable row level security;
revoke all on private.portfolio_chatgpt_ai_research from public,anon,authenticated;
grant select on private.portfolio_chatgpt_ai_research to authenticated;
create policy read_own_chatgpt_ai_research on private.portfolio_chatgpt_ai_research for select to authenticated
 using (user_id=(select auth.uid()) and (select private.verified_member()) and (select private.has_portfolio_research_access()));

create function private.portfolio_chatgpt_research_member(p_email text)
 returns uuid language sql stable security invoker set search_path = '' as $$
 select u.id from auth.users u where lower(u.email)=lower(p_email) and u.email_confirmed_at is not null
  and exists (select 1 from public.memberships m where m.user_id=u.id and m.plan in ('research','pro')
    and m.status in ('active','canceling') and m.period_start<=now() and now()<m.period_end)
$$;

create function private.portfolio_chatgpt_ai_scope(p_email text)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with target as (select private.portfolio_chatgpt_research_member(p_email) as uid,(now() at time zone 'Asia/Taipei')::date as day),
 expected as (select t.*, (private.portfolio_ai_sessions(t.day))[1:5] as dates from target t where uid is not null)
 select jsonb_build_object('day',e.day,'sessions',e.dates,'symbols_with_prices',coalesce((
   select jsonb_agg(distinct r.symbol order by r.symbol) from private.portfolio_chatgpt_ai_research r
   where r.user_id=e.uid and r.session_date=e.dates[1] and r.day between e.day-6 and e.day
  ),'[]'::jsonb))
 from expected e
$$;

create function private.record_portfolio_chatgpt_ai_research(p_email text,p_day date,p_rows jsonb)
 returns integer language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := private.portfolio_chatgpt_research_member(p_email);
  dates date[] := (private.portfolio_ai_sessions(p_day))[1:5];
  item jsonb;
  links jsonb;
  bars jsonb;
  source jsonb;
  bar jsonb;
  low_value numeric;
  high_value numeric;
  close_value numeric;
  previous_value numeric;
  written integer := 0;
  inserted integer;
 begin
  if member_id is null then raise insufficient_privilege; end if;
  if p_day is distinct from (now() at time zone 'Asia/Taipei')::date or cardinality(dates)<>5
   or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 50
   or (select count(distinct x->>'symbol') from jsonb_array_elements(p_rows) x)<>jsonb_array_length(p_rows) then
   raise invalid_parameter_value;
  end if;
  for item in select value from jsonb_array_elements(p_rows) loop
   links := item->'sources';
   bars := item->'bars';
   if coalesce(item->>'symbol','') !~ '^[A-Z][A-Z0-9.-]{0,11}$'
    or jsonb_typeof(bars) is distinct from 'array' or jsonb_array_length(bars)<>5
    or jsonb_typeof(links) is distinct from 'array' or jsonb_array_length(links) not between 2 and 4
    or (select count(distinct regexp_replace(lower(split_part(x->>'url','/',3)),'^www\.',''))
      from jsonb_array_elements(links) x)<2 then raise invalid_parameter_value; end if;
   for source in select value from jsonb_array_elements(links) loop
    if coalesce(source->>'url','') !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'
     or char_length(source->>'url')>600 or coalesce(char_length(btrim(source->>'title')),0) not between 1 and 160 then
     raise invalid_parameter_value;
    end if;
   end loop;
   if (select array_agg(x->>'session_date' order by x->>'session_date' desc) from jsonb_array_elements(bars) x)
     is distinct from dates::text[] then raise invalid_parameter_value; end if;
   for bar in select value from jsonb_array_elements(bars) loop
    if exists (select 1 from unnest(array['low','high','close']) k where
       jsonb_typeof(bar->k) is distinct from 'number' or bar->>k !~ '^[0-9]{1,9}(\.[0-9]{1,6})?$')
      or (bar->>'low')::numeric<=0 or (bar->>'close')::numeric not between (bar->>'low')::numeric and (bar->>'high')::numeric then
     raise invalid_parameter_value;
    end if;
   end loop;
   select min(x.low),max(x.high),max(x.close) filter(where x.session_date=dates[1]),max(x.close) filter(where x.session_date=dates[2])
    into low_value,high_value,close_value,previous_value
    from jsonb_to_recordset(bars) x(session_date date,low numeric,high numeric,close numeric);
   if low_value>=high_value then raise invalid_parameter_value; end if;
   insert into private.portfolio_chatgpt_ai_research(user_id,day,symbol,session_date,price,sources)
   values(member_id,p_day,item->>'symbol',dates[1],jsonb_build_object(
    'session_date',dates[1],'start_date',dates[5],'observation_count',5,'close',close_value,'previous_close',previous_value,
    'range_low',low_value,'range_high',high_value),links)
   on conflict (user_id,day,symbol) do nothing;
   get diagnostics inserted = row_count;
   written := written+inserted;
  end loop;
  return written;
 end
$$;

create function private.member_portfolio_chatgpt_prices(p_day date)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by t.symbol),'[]'::jsonb) from (
  select distinct on (r.symbol) r.symbol,r.price,r.sources,r.recorded_at
  from private.portfolio_chatgpt_ai_research r
  where r.user_id=(select auth.uid()) and r.day between p_day-6 and p_day
   and r.session_date=private.portfolio_us_session(p_day)
  order by r.symbol,r.day desc
 ) t
$$;

revoke all on function private.portfolio_chatgpt_research_member(text),private.portfolio_chatgpt_ai_scope(text),
 private.record_portfolio_chatgpt_ai_research(text,date,jsonb),private.member_portfolio_chatgpt_prices(date)
 from public,anon,authenticated;
grant execute on function private.member_portfolio_chatgpt_prices(date) to authenticated;
-- The existing member-board function remains security invoker and reuses the existing NYSE calendar.
grant execute on function private.portfolio_us_session(date) to authenticated;

create or replace function public.portfolio_daily_board(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with history as materialized (select public.portfolio_daily_history(p_day) as journal)
 select journal || jsonb_build_object(
  'focus',(select to_jsonb(f) - 'user_id' from private.portfolio_daily_focus f
    where f.user_id=(select auth.uid()) and f.day=(journal->>'day')::date),
  'sectors',(select jsonb_agg(to_jsonb(b) order by b.ordinal) from private.portfolio_sector_benchmarks() b),
  'watch',coalesce((select r.payload->'watchlist' from public.research_state r
    where r.user_id=(select auth.uid()) and (select private.has_portfolio_research_access())), '[]'::jsonb),
  'daily_evidence',private.member_portfolio_daily_evidence(coalesce(p_day,(now() at time zone 'Asia/Taipei')::date)),
  'ai_history',case when p_day is null then private.member_portfolio_ai_history() end,
  'ai_chatgpt_prices',case when p_day is null then private.member_portfolio_chatgpt_prices((now() at time zone 'Asia/Taipei')::date) end
 ) from history where private.verified_member() and private.has_portfolio_research_access();
$$;

commit;
