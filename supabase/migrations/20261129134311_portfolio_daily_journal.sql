-- QuantPath member database. Each local date retains the inputs that existed at capture.
begin;

create table private.portfolio_daily_runs (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 captured_at timestamptz not null,
 origin text not null check (origin in ('scheduled', 'initial')),
 method_version smallint not null default 1,
 primary key (user_id, day)
);

create table private.portfolio_daily_positions (
 user_id uuid not null,
 day date not null,
 account text not null,
 symbol text not null,
 quantity private.portfolio_number not null,
 reference_price private.portfolio_number,
 price_date date,
 buy_at_or_below private.portfolio_number,
 sell_at_or_above private.portfolio_number,
 state text not null check (state in ('missing-price', 'stale-price', 'no-rule', 'buy-threshold', 'sell-threshold', 'within-range')),
 primary key (user_id, day, account, symbol),
 foreign key (user_id, day) references private.portfolio_daily_runs(user_id, day) on delete cascade
);

create index portfolio_daily_price_history on private.portfolio_daily_positions(user_id, account, symbol, day desc);

create table private.portfolio_daily_events (
 user_id uuid not null,
 event_id uuid not null,
 day date not null,
 account text not null,
 symbol text not null,
 recorded_at timestamptz not null default now(),
 action text not null check (action in ('watch', 'skip', 'buy', 'sell')),
 note text not null default '' check (char_length(note) <= 500),
 execution_date date,
 execution_quantity private.portfolio_number check (execution_quantity > 0),
 execution_price private.portfolio_number check (execution_price > 0),
 primary key (user_id, event_id),
 foreign key (user_id, day, account, symbol) references private.portfolio_daily_positions(user_id, day, account, symbol) on delete cascade,
 check (
  (action in ('buy','sell') and execution_date is not null and execution_quantity is not null and execution_price is not null)
  or (action in ('watch','skip') and execution_date is null and execution_quantity is null and execution_price is null)
 ),
 check (execution_date >= date '2000-01-01' and execution_date <= (now() at time zone 'America/New_York')::date)
);

create index portfolio_daily_events_by_day on private.portfolio_daily_events(user_id, day, recorded_at desc, event_id);

create table private.portfolio_daily_briefs (
 user_id uuid not null,
 day date not null,
 created_at timestamptz not null default now(),
 session_date date not null check (session_date between day - 14 and day),
 summary text not null check (char_length(summary) between 1 and 2200),
 research jsonb not null check (jsonb_typeof(research) = 'array'),
 primary key (user_id, day),
 foreign key (user_id, day) references private.portfolio_daily_runs(user_id, day) on delete cascade
);

do $$
declare table_name text;
begin
 foreach table_name in array array['portfolio_daily_runs', 'portfolio_daily_positions', 'portfolio_daily_events', 'portfolio_daily_briefs'] loop
  execute format('alter table private.%I enable row level security', table_name);
  execute format('revoke all on table private.%I from public, anon, authenticated', table_name);
  execute format('grant select on table private.%I to authenticated', table_name);
  execute format('create policy own_daily_journal on private.%I for select to authenticated
   using (user_id = (select auth.uid()) and (select private.verified_member()) and (select private.has_portfolio_research_access()))', table_name);
 end loop;
end; $$;

grant insert (user_id, event_id, day, account, symbol, action, note, execution_date, execution_quantity, execution_price)
 on private.portfolio_daily_events to authenticated;
create policy append_own_daily_event on private.portfolio_daily_events for insert to authenticated
 with check (
  user_id = (select auth.uid()) and day >= (now() at time zone 'Asia/Taipei')::date - 30
  and (select private.verified_member()) and (select private.has_portfolio_research_access())
 );

-- Management-only capture. A rerun preserves the already recorded inputs and decisions.
create function private.capture_portfolio_daily(p_origin text default 'scheduled', p_email text default null)
 returns integer language sql security invoker set search_path = '' as $$
 with clock as (
  select now() as captured_at, (now() at time zone 'Asia/Taipei')::date as day
 ), holdings as materialized (
  select p.* from private.portfolio_positions p
  join auth.users u on u.id = p.user_id and u.email_confirmed_at is not null
  where p.market = 'US' and (p_email is null or lower(u.email) = lower(p_email))
   and exists (
    select 1 from public.memberships m
    where m.user_id = p.user_id and m.plan in ('research', 'pro') and m.status in ('active','canceling')
     and m.period_start <= now() and now() < m.period_end
   )
 ), new_runs as (
  insert into private.portfolio_daily_runs (user_id, day, captured_at, origin)
  select distinct h.user_id, clock.day, clock.captured_at, p_origin from holdings h cross join clock
  on conflict (user_id, day) do nothing returning user_id, day
 ), saved as (
  insert into private.portfolio_daily_positions
   (user_id, day, account, symbol, quantity, reference_price, price_date, buy_at_or_below, sell_at_or_above, state)
  select h.user_id, r.day, h.account, h.symbol, h.quantity, h.reference_price, h.price_date, h.buy_at_or_below, h.sell_at_or_above,
   case
    when h.reference_price is null then 'missing-price'
    when h.price_date not between r.day - 4 and r.day then 'stale-price'
    when h.reference_price >= h.sell_at_or_above then 'sell-threshold'
    when h.reference_price <= h.buy_at_or_below then 'buy-threshold'
    when h.buy_at_or_below is null and h.sell_at_or_above is null then 'no-rule'
    else 'within-range'
   end
  from holdings h join new_runs r using (user_id)
  returning user_id
 )
 select count(*)::integer from saved;
$$;

-- Return only the frozen, deduplicated tickers needed by the user's scheduled research.
create function private.portfolio_daily_research_scope(p_email text)
 returns table(day date, symbols text[], has_brief boolean)
 language plpgsql security invoker set search_path = '' as $$
 begin
  if coalesce(btrim(p_email), '') = '' then raise invalid_parameter_value; end if;
  if (now() at time zone 'Asia/Taipei')::time >= time '18:00' then
   perform private.capture_portfolio_daily('scheduled', p_email);
  end if;
  return query
   select r.day,
    array(select distinct p.symbol from private.portfolio_daily_positions p where p.user_id = r.user_id and p.day = r.day order by p.symbol),
    exists(select 1 from private.portfolio_daily_briefs b where b.user_id = r.user_id and b.day = r.day)
   from private.portfolio_daily_runs r
   join auth.users u on u.id = r.user_id and u.email_confirmed_at is not null
   where lower(u.email) = lower(p_email) and r.day = (now() at time zone 'Asia/Taipei')::date
    and exists (
     select 1 from public.memberships m where m.user_id = r.user_id and m.plan in ('research','pro')
      and m.status in ('active','canceling') and m.period_start <= now() and now() < m.period_end
    );
 end;
$$;

-- Only the management connection may publish the evidence brief. Browser members can append their own actions.
create function private.record_portfolio_daily_brief(p_email text, p_day date, p_session date, p_summary text, p_research jsonb)
 returns boolean language plpgsql security invoker set search_path = '' as $$
 declare
  owner_id uuid;
  expected_symbols text[];
 begin
  select s.symbols into expected_symbols from private.portfolio_daily_research_scope(p_email) s where s.day = p_day;
  if expected_symbols is null then
   raise insufficient_privilege;
  end if;
  select r.user_id into strict owner_id from private.portfolio_daily_runs r join auth.users u on u.id = r.user_id
   where r.day = p_day and lower(u.email) = lower(p_email);
  if jsonb_typeof(p_research) is distinct from 'array' or octet_length(p_research::text) > 400000
   or jsonb_array_length(p_research) > cardinality(expected_symbols)
   or p_session is null or p_session not between p_day - 14 and (now() at time zone 'America/New_York')::date then
   raise invalid_parameter_value;
  end if;
  if exists (
   select 1 from jsonb_array_elements(p_research) r
   where coalesce(r->>'symbol' = any(expected_symbols), false) = false
    or coalesce(r->>'action', '') not in ('review_add','review_reduce','watch','investigate','data_gap')
    or coalesce(r->>'trend', '') not in ('up','down','mixed','unknown')
    or coalesce(char_length(r->>'reason'), 0) not between 1 and 900
    or coalesce(char_length(r->>'condition'), 0) not between 1 and 600
    or case when jsonb_typeof(r->'sources') = 'array' then jsonb_array_length(r->'sources') > 8 else true end
  ) or (select count(distinct r->>'symbol') from jsonb_array_elements(p_research) r) <> jsonb_array_length(p_research) then
   raise invalid_parameter_value;
  end if;
  if exists (
   select 1 from jsonb_array_elements(p_research) r cross join lateral jsonb_array_elements(r->'sources') s
   where coalesce(s->>'kind','') not in ('filing','issuer','market','news')
    or coalesce(char_length(s->>'title'),0) not between 1 and 160
    or coalesce(s->>'url','') !~ '^https://[a-zA-Z0-9.-]+(/[^[:space:]]*)?$'
    or char_length(s->>'url') > 600
    or coalesce(s->>'date','') !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
    or (s->>'date')::date > p_day
  ) or exists (
   select 1 from jsonb_array_elements(p_research) r
   where (select count(distinct s->>'url') from jsonb_array_elements(r->'sources') s) <> jsonb_array_length(r->'sources')
    or (r->>'action' in ('review_add','review_reduce') and jsonb_array_length(r->'sources') < 2)
  ) then
   raise invalid_parameter_value;
  end if;
  insert into private.portfolio_daily_briefs (user_id, day, session_date, summary, research)
  values (owner_id, p_day, p_session, p_summary, p_research)
  on conflict (user_id, day) do nothing;
  return found;
 end;
$$;

create function public.portfolio_daily_history(p_day date default null)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 with days as materialized (
  select r.day, r.captured_at, r.origin,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)) as positions,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)
     and p.state not in ('missing-price','stale-price')) as priced,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)
     and p.state in ('buy-threshold','sell-threshold','within-range')) as checked,
   (select count(*) from private.portfolio_daily_positions p where (p.user_id,p.day) = (r.user_id,r.day)
     and p.state in ('buy-threshold','sell-threshold')) as hits,
   (select count(*) from private.portfolio_daily_events e where (e.user_id,e.day) = (r.user_id,r.day)) as events,
   (select jsonb_array_length(b.research) from private.portfolio_daily_briefs b where (b.user_id,b.day) = (r.user_id,r.day)) as researched
  from private.portfolio_daily_runs r where r.user_id = (select auth.uid()) order by r.day desc limit 30
 ), chosen as (
  select day from days where day = coalesce(p_day, (select max(day) from days))
 ), positions as (
  select to_jsonb(p) - 'user_id' as item, p.symbol, p.account, p.state, p.reference_price, p.price_date,
   prior.reference_price as earlier_reference, prior.price_date as earlier_date
  from private.portfolio_daily_positions p cross join chosen c
  left join lateral (
   select q.reference_price, q.price_date from private.portfolio_daily_positions q
   where (q.user_id,q.account,q.symbol) = (p.user_id,p.account,p.symbol) and q.day < p.day
    and q.price_date < p.price_date and q.state not in ('missing-price','stale-price')
   order by q.price_date desc, q.day desc limit 1
  ) prior on p.state not in ('missing-price','stale-price')
  where p.user_id = (select auth.uid()) and p.day = c.day
 )
 select jsonb_build_object(
  'days', coalesce((select jsonb_agg(to_jsonb(d) order by d.day desc) from days d), '[]'::jsonb),
  'day', (select day from chosen),
  'positions', coalesce((select jsonb_agg(
    p.item || jsonb_build_object('earlier_reference', p.earlier_reference, 'earlier_date', p.earlier_date)
    order by case p.state when 'sell-threshold' then 0 when 'buy-threshold' then 1 else 2 end, p.symbol, p.account
   ) from positions p), '[]'::jsonb),
  'brief', (select to_jsonb(b) - 'user_id' from private.portfolio_daily_briefs b where b.user_id = (select auth.uid()) and b.day = (select day from chosen)),
  'events', coalesce((select jsonb_agg(to_jsonb(e) - 'user_id' order by e.recorded_at desc, e.event_id)
   from private.portfolio_daily_events e where e.user_id = (select auth.uid()) and e.day = (select day from chosen)), '[]'::jsonb)
 );
$$;

create function public.add_portfolio_daily_event(
 p_event_id uuid, p_day date, p_account text, p_symbol text, p_action text, p_note text default '',
 p_execution_date date default null, p_execution_quantity numeric default null, p_execution_price numeric default null
) returns boolean language plpgsql security invoker set search_path = '' as $$
 declare
  owner_id uuid := auth.uid();
 begin
  if owner_id is null or not private.verified_member() or not private.has_portfolio_research_access() then
   raise insufficient_privilege;
  end if;
  if p_day is null or p_day < (now() at time zone 'Asia/Taipei')::date - 30 or not exists (
   select 1 from private.portfolio_daily_positions p where (p.user_id,p.day,p.account,p.symbol) = (owner_id,p_day,p_account,p_symbol)
  ) then
   raise invalid_parameter_value;
  end if;
  insert into private.portfolio_daily_events (user_id, event_id, day, account, symbol, action, note, execution_date, execution_quantity, execution_price)
  values (owner_id, p_event_id, p_day, p_account, p_symbol, p_action, coalesce(btrim(p_note),''), p_execution_date, p_execution_quantity, p_execution_price)
  on conflict (user_id, event_id) do nothing;
  return found;
 end;
$$;

revoke all on function private.capture_portfolio_daily(text,text), private.portfolio_daily_research_scope(text),
 private.record_portfolio_daily_brief(text,date,date,text,jsonb) from public, anon, authenticated;
revoke all on function public.portfolio_daily_history(date), public.add_portfolio_daily_event(uuid,date,text,text,text,text,date,numeric,numeric)
 from public, anon, authenticated;
grant execute on function public.portfolio_daily_history(date), public.add_portfolio_daily_event(uuid,date,text,text,text,text,date,numeric,numeric)
 to authenticated;

-- The managed member database runs pg_cron on UTC. 10:00 UTC = 18:00 Taipei year-round.
select cron.schedule('quantpath_portfolio_daily_snapshot', '0 10 * * *', $job$select private.capture_portfolio_daily();$job$);

commit;
