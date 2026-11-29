-- Apply to the QuantPath member database, alongside private.verified_member().
begin;

create domain private.portfolio_number as numeric
 check (value >= 0 and value < 1000000000 and scale(value) <= 6);

create table private.portfolio_positions (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 account text not null check (account = btrim(account) and account ~ '^[[:alnum:]][[:alnum:] ._-]{0,39}$'),
 market text not null check (market in ('US', 'TW')),
 symbol text not null check (symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$' and (market <> 'TW' or symbol !~ '\.(TW|TWO)$')),
 quantity private.portfolio_number not null check (quantity > 0),
 unit_cost private.portfolio_number not null,
 reference_price private.portfolio_number check (reference_price > 0),
 price_date date check (price_date >= date '2000-01-01' and price_date <= (now() at time zone 'Asia/Taipei')::date),
 buy_at_or_below private.portfolio_number check (buy_at_or_below > 0),
 sell_at_or_above private.portfolio_number check (sell_at_or_above > 0),
 revision uuid not null default gen_random_uuid(),
 primary key (user_id, account, market, symbol),
 check ((reference_price is null) = (price_date is null)),
 check (buy_at_or_below < sell_at_or_above)
);

alter table private.portfolio_positions enable row level security;
create policy own_portfolio_positions on private.portfolio_positions for all to authenticated
 using (user_id = (select auth.uid()) and (select private.verified_member()))
 with check (user_id = (select auth.uid()) and (select private.verified_member()));
revoke all on private.portfolio_positions from public, anon, authenticated;
grant select, insert, update, delete on private.portfolio_positions to authenticated;

create function public.member_portfolio()
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select coalesce(jsonb_agg((to_jsonb(p) - 'user_id') || jsonb_build_object('currency', case p.market when 'TW' then 'TWD' else 'USD' end)
                           order by p.account, p.market, p.symbol), '[]'::jsonb)
 from private.portfolio_positions p where p.user_id = (select auth.uid());
$$;

create function public.change_member_portfolio(p_changes jsonb, p_remove boolean default false)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := auth.uid();
  change_count integer;
 begin
  if member_id is null or not private.verified_member() then
   raise insufficient_privilege;
  end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or p_remove is null then
   raise invalid_parameter_value;
  end if;
  change_count := jsonb_array_length(p_changes);
  if change_count < 1 or change_count > 200 or (p_remove and change_count <> 1) then
   raise invalid_parameter_value;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(member_id::text, 0));
  if exists (
    select 1 from jsonb_to_recordset(p_changes) c(account text, market text, symbol text, expected_revision uuid)
    left join private.portfolio_positions p on p.user_id = member_id and (p.account, p.market, p.symbol) = (c.account, c.market, c.symbol)
    where c.expected_revision is distinct from p.revision or (p_remove and p.revision is null)
  ) then
   return jsonb_build_object('status', 'conflict', 'positions', public.member_portfolio());
  end if;

  if p_remove then
   delete from private.portfolio_positions p using jsonb_to_recordset(p_changes) c(account text, market text, symbol text)
   where p.user_id = member_id and (p.account, p.market, p.symbol) = (c.account, c.market, c.symbol);
  else
   if (
    select count(*) from private.portfolio_positions p where p.user_id = member_id
   ) + (
    select count(*) from jsonb_to_recordset(p_changes) c(expected_revision uuid) where c.expected_revision is null
   ) > 200 then
    return jsonb_build_object('status', 'limit');
   end if;
   insert into private.portfolio_positions (user_id, account, market, symbol, quantity, unit_cost, reference_price, price_date, buy_at_or_below, sell_at_or_above)
   select member_id, c.account, c.market, c.symbol, c.quantity, c.unit_cost, c.reference_price, c.price_date, c.buy_at_or_below, c.sell_at_or_above
   from jsonb_to_recordset(p_changes) c(account text, market text, symbol text, quantity numeric, unit_cost numeric,
      reference_price numeric, price_date date, buy_at_or_below numeric, sell_at_or_above numeric)
   on conflict (user_id, account, market, symbol) do update
   set quantity = excluded.quantity, unit_cost = excluded.unit_cost, reference_price = excluded.reference_price,
       price_date = excluded.price_date, buy_at_or_below = excluded.buy_at_or_below, sell_at_or_above = excluded.sell_at_or_above,
       revision = gen_random_uuid();
  end if;
  return jsonb_build_object('status', 'saved', 'positions', public.member_portfolio());
 end;
$$;

revoke all on function public.member_portfolio(), public.change_member_portfolio(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.member_portfolio(), public.change_member_portfolio(jsonb, boolean) to authenticated;

commit;
