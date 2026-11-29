-- QuantPath member database. Extend the daily record without rewriting earlier reports or fills.
begin;

create function private.portfolio_sector_benchmarks()
 returns table(symbol text, sector text, ordinal int)
 language sql immutable security invoker set search_path = '' as $$
 values ('XLK','technology',1), ('XLF','financials',2), ('XLE','energy',3), ('XLV','health',4),
  ('XLI','industrials',5), ('XLY','discretionary',6), ('XLP','staples',7), ('XLC','communication',8),
  ('XLB','materials',9), ('XLRE','real-estate',10), ('XLU','utilities',11);
$$;

create table private.portfolio_daily_focus (
 user_id uuid not null,
 day date not null,
 captured_at timestamptz not null default now(),
 universe jsonb not null check (jsonb_typeof(universe) = 'array'),
 published_at timestamptz,
 session_date date check (session_date between day - 14 and day),
 summary text check (char_length(summary) between 1 and 2200),
 research jsonb check (jsonb_typeof(research) = 'array'),
 primary key (user_id, day),
 foreign key (user_id, day) references private.portfolio_daily_runs(user_id, day) on delete cascade
);

alter table private.portfolio_daily_focus enable row level security;
revoke all on private.portfolio_daily_focus from public, anon, authenticated;
grant select on private.portfolio_daily_focus to authenticated;
create policy read_own_portfolio_focus on private.portfolio_daily_focus for select to authenticated
 using (user_id = (select auth.uid()) and (select private.verified_member()) and (select private.has_portfolio_research_access()));

create index portfolio_daily_fills_by_symbol on private.portfolio_daily_events
 (user_id, symbol, execution_date desc, recorded_at desc, event_id) where action in ('buy','sell');

create function private.capture_portfolio_focus(p_email text default null)
 returns integer language plpgsql security invoker set search_path = '' as $$
 declare
  selected_day date := (now() at time zone 'Asia/Taipei')::date;
  saved integer;
 begin
  perform private.capture_portfolio_daily('scheduled',p_email);
  -- A paid member can follow a watchlist or an exit even with no active holdings.
  insert into private.portfolio_daily_runs (user_id,day,captured_at,origin)
   select distinct u.id,selected_day,now(),'scheduled' from auth.users u
   join public.memberships m on m.user_id = u.id
   where u.email_confirmed_at is not null and (p_email is null or lower(u.email) = lower(p_email))
    and m.plan in ('research','pro') and m.status in ('active','canceling')
    and m.period_start <= now() and now() < m.period_end
   on conflict (user_id,day) do nothing;

  with eligible as materialized (
   select r.user_id,r.day from private.portfolio_daily_runs r
   join auth.users u on u.id = r.user_id and u.email_confirmed_at is not null
   where r.day = selected_day and (p_email is null or lower(u.email) = lower(p_email))
    and not exists (select 1 from private.portfolio_daily_focus f where (f.user_id,f.day) = (r.user_id,r.day))
    and exists (select 1 from public.memberships m where m.user_id = r.user_id and m.plan in ('research','pro')
     and m.status in ('active','canceling') and m.period_start <= now() and now() < m.period_end)
  )
  insert into private.portfolio_daily_focus (user_id,day,universe)
   select m.user_id, m.day, coalesce((
    with holding as materialized (
     select distinct p.symbol from private.portfolio_daily_positions p where (p.user_id,p.day) = (m.user_id,m.day)
    ), fills as (
     select distinct on (e.symbol) e.symbol,e.action,e.execution_date,e.execution_price
     from private.portfolio_daily_events e where e.user_id = m.user_id and e.action in ('buy','sell')
      and e.execution_date between m.day - 90 and (now() at time zone 'America/New_York')::date
      and e.recorded_at <= now()
     order by e.symbol,e.execution_date desc,e.recorded_at desc,e.event_id desc
    ), listed as (
     select distinct symbol from public.research_state r
     cross join lateral jsonb_array_elements_text(
      case when jsonb_typeof(r.payload->'watchlist') = 'array' then r.payload->'watchlist' else '[]'::jsonb end
     ) as w(symbol)
     where r.user_id = m.user_id and symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
    ), symbols as (
     select symbol from holding union select symbol from listed
     union select symbol from fills where action = 'sell'
     union select b.symbol from private.portfolio_sector_benchmarks() b
     union select 'SPY'
    )
    select jsonb_agg(jsonb_build_object(
     'symbol',s.symbol,'held',h.symbol is not null,'watched',w.symbol is not null,
     'sector',b.sector,
     'sold_on',case when f.action = 'sell' then f.execution_date end,
     'sold_price',case when f.action = 'sell' then f.execution_price end
    ) order by s.symbol)
    from symbols s left join holding h using (symbol) left join listed w using (symbol)
    left join fills f using (symbol) left join private.portfolio_sector_benchmarks() b using (symbol)
   ),'[]'::jsonb)
   from eligible m
   on conflict (user_id,day) do nothing;
  get diagnostics saved = row_count;
  return saved;
 end;
$$;

-- Read only the data needed to reason about each public ticker. No user IDs, broker names or share counts.
create function private.portfolio_action_scope(p_email text)
 returns table(day date, universe jsonb, has_report boolean)
 language plpgsql security invoker set search_path = '' as $$
 begin
  if coalesce(btrim(p_email),'') = '' then raise invalid_parameter_value; end if;
  if (now() at time zone 'Asia/Taipei')::time >= time '18:00' then
   perform private.capture_portfolio_focus(p_email);
  end if;
  return query
   select f.day, f.universe, f.published_at is not null
   from private.portfolio_daily_focus f
   join auth.users u on u.id = f.user_id and u.email_confirmed_at is not null
   where lower(u.email) = lower(p_email) and f.day = (now() at time zone 'Asia/Taipei')::date
    and exists (select 1 from public.memberships m where m.user_id = f.user_id and m.plan in ('research','pro')
     and m.status in ('active','canceling') and m.period_start <= now() and now() < m.period_end);
 end;
$$;

create function private.record_portfolio_action_plan(p_email text, p_day date, p_session date, p_summary text, p_research jsonb)
 returns boolean language plpgsql security invoker set search_path = '' as $$
 declare
  owner_id uuid;
  expected jsonb;
  item jsonb;
  prices jsonb;
  links jsonb;
  close_value numeric;
  previous_value numeric;
  low_value numeric;
  high_value numeric;
 begin
  select s.universe into expected from private.portfolio_action_scope(p_email) s where s.day = p_day;
  if expected is null then raise insufficient_privilege; end if;
  select id into strict owner_id from auth.users where lower(email) = lower(p_email) and email_confirmed_at is not null;
  if p_session is null or p_session not between p_day - 14 and least(p_day,(now() at time zone 'America/New_York')::date)
   or p_summary is null or char_length(btrim(p_summary)) not between 1 and 2200
   or jsonb_typeof(p_research) is distinct from 'array' or octet_length(p_research::text) > 1200000 then
   raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_research) not between 1 and jsonb_array_length(expected)
   or (select count(distinct r->>'symbol') from jsonb_array_elements(p_research) r) <> jsonb_array_length(p_research) then
   raise invalid_parameter_value;
  end if;

  for item in select value from jsonb_array_elements(p_research) loop
   links := item->'sources';
   if not exists (select 1 from jsonb_array_elements(expected) e where e->>'symbol' = item->>'symbol')
    or coalesce(item->>'action','') not in ('hold','review_add','review_reduce','review_exit','reentry','watch','investigate','data_gap')
    or coalesce(item->>'trend','') not in ('up','down','mixed','unknown')
    or coalesce(char_length(item->>'reason'),0) not between 1 and 900
    or coalesce(char_length(item->>'condition'),0) not between 1 and 600
    or exists (select 1 from unnest(array['entry_condition','reduce_condition','exit_condition']) as k
     where item->k is not null and item->k <> 'null'::jsonb and (jsonb_typeof(item->k) <> 'string' or char_length(item->>k) not between 1 and 450))
    or jsonb_typeof(links) is distinct from 'array' then
    raise invalid_parameter_value;
   end if;
   if jsonb_array_length(links) > 8 or exists (
    select 1 from jsonb_array_elements(links) s
    where coalesce(s->>'kind','') not in ('market','filing','issuer','news')
     or coalesce(char_length(s->>'title'),0) not between 1 and 160
     or coalesce(s->>'url','') !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$' or char_length(s->>'url') > 600
     or coalesce(s->>'date','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' or (s->>'date')::date > p_day
   ) or (select count(distinct s->>'url') from jsonb_array_elements(links) s) <> jsonb_array_length(links) then
    raise invalid_parameter_value;
   end if;
   if item->'session_move' is not null and item->'session_move' <> 'null'::jsonb then
    if jsonb_typeof(item->'session_move') is distinct from 'number'
     or item->>'session_move' !~ '^-?[0-9]{1,4}(\.[0-9]{1,4})?$'
     or (item->>'session_move')::numeric not between -100 and 1000
     or not exists (select 1 from jsonb_array_elements(links) s where s->>'kind'='market' and s->>'date'=p_session::text) then
     raise invalid_parameter_value;
    end if;
   end if;

   prices := item->'price';
   if prices is null or prices = 'null'::jsonb then
    if item->>'action' in ('review_add','review_reduce','review_exit','reentry') and jsonb_array_length(links) < 2 then
     raise invalid_parameter_value;
    end if;
    continue;
   end if;
   if jsonb_typeof(prices) is distinct from 'object'
    or coalesce(prices->>'session_date','') <> p_session::text
    or coalesce(prices->>'start_date','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    or (prices->>'start_date')::date not between p_session - 14 and p_session - 4
    or coalesce(prices->>'observation_count','') <> '5'
    or exists (select 1 from unnest(array['close','previous_close','range_low','range_high']) k
     where jsonb_typeof(prices->k) is distinct from 'number' or prices->>k !~ '^[0-9]{1,9}(\.[0-9]{1,6})?$')
    or (select count(distinct regexp_replace(lower(split_part(s->>'url','/',3)),'^www\.',''))
        from jsonb_array_elements(links) s where s->>'kind' = 'market' and s->>'date' = p_session::text) < 2 then
    raise invalid_parameter_value;
   end if;
   close_value := (prices->>'close')::numeric;
   previous_value := (prices->>'previous_close')::numeric;
   low_value := (prices->>'range_low')::numeric;
   high_value := (prices->>'range_high')::numeric;
   if low_value <= 0 or high_value <= low_value or close_value not between low_value and high_value
    or previous_value not between low_value and high_value then
    raise invalid_parameter_value;
   end if;
  end loop;

  update private.portfolio_daily_focus
   set published_at = now(), session_date = p_session, summary = btrim(p_summary), research = p_research
   where user_id = owner_id and day = p_day and published_at is null;
  return found;
 end;
$$;

create function public.portfolio_daily_board(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with history as materialized (select public.portfolio_daily_history(p_day) as journal)
 select journal || jsonb_build_object(
  'focus',(select to_jsonb(f) - 'user_id' from private.portfolio_daily_focus f
    where f.user_id = (select auth.uid()) and f.day = (journal->>'day')::date),
  'sectors',(select jsonb_agg(to_jsonb(b) order by b.ordinal) from private.portfolio_sector_benchmarks() b),
  'watch',coalesce((select r.payload->'watchlist' from public.research_state r
    where r.user_id = (select auth.uid()) and (select private.has_portfolio_research_access())), '[]'::jsonb)
 )
 from history where private.verified_member() and private.has_portfolio_research_access();
$$;

-- Use the existing research watchlist and update its watch field under the row lock.
create function public.change_portfolio_daily_watch(p_symbol text,p_add boolean)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := auth.uid();
  member_limit integer;
  existing jsonb;
  watch jsonb;
 begin
  if member_id is null or not private.verified_member() or not private.has_portfolio_research_access() then raise insufficient_privilege; end if;
  if p_symbol is null or p_symbol !~ '^[A-Z0-9][A-Z0-9.-]{0,11}$' or p_add is null then raise invalid_parameter_value; end if;
  select max(case when m.plan = 'pro' then 200 else 30 end) into member_limit
   from public.memberships m where m.user_id = member_id and m.plan in ('research','pro') and m.status in ('active','canceling')
    and m.period_start <= now() and now() < m.period_end;
  insert into public.research_state(user_id,payload) values (member_id,'{"watchlist":[],"saved":[]}'::jsonb)
   on conflict (user_id) do nothing;
  select r.payload into strict existing from public.research_state r where r.user_id = member_id for update;
  watch := existing->'watchlist';
  if jsonb_typeof(watch) is distinct from 'array' then raise invalid_parameter_value; end if;
  if p_add and not (watch ? p_symbol) then
   if jsonb_array_length(watch) >= member_limit then return jsonb_build_object('status','limit'); end if;
   watch := watch || to_jsonb(p_symbol);
  elsif not p_add then
   watch := watch - p_symbol;
  end if;
  update public.research_state set payload=jsonb_set(existing,'{watchlist}',watch) where user_id=member_id;
  return jsonb_build_object('status','saved','watch',watch);
 end;
$$;

revoke all on function private.portfolio_sector_benchmarks(), private.capture_portfolio_focus(text),
 private.portfolio_action_scope(text), private.record_portfolio_action_plan(text,date,date,text,jsonb),
 public.portfolio_daily_board(date), public.change_portfolio_daily_watch(text,boolean) from public, anon, authenticated;
grant execute on function private.portfolio_sector_benchmarks(), public.portfolio_daily_board(date),
 public.change_portfolio_daily_watch(text,boolean) to authenticated;

-- Update the existing 18:00 Taipei job in place.
select cron.schedule('quantpath_portfolio_daily_snapshot', '0 10 * * *', $job$select private.capture_portfolio_focus();$job$);

commit;
