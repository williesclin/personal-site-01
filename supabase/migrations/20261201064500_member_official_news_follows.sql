-- Apply to the QuantPath member database, alongside private.verified_member().
begin;

create table private.member_official_news_follows (
 user_id uuid not null references auth.users(id) on delete cascade,
 symbol text not null check (symbol in ('NVDA', 'AMD', 'MSFT', 'TSM', 'IVV', 'VTI', 'QQQ', 'CIBR', '0050', 'QQQM')),
 primary key (user_id, symbol)
);

alter table private.member_official_news_follows enable row level security;
create policy own_official_news_follows on private.member_official_news_follows for all to authenticated
 using (user_id = (select auth.uid()) and (select private.verified_member()))
 with check (user_id = (select auth.uid()) and (select private.verified_member()));
revoke all on private.member_official_news_follows from public, anon, authenticated;
grant select, insert, delete on private.member_official_news_follows to authenticated;

create function public.member_official_news_follows(p_symbol text default null, p_following boolean default null)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 member_id uuid := auth.uid();
begin
 if member_id is null or not private.verified_member() then
  raise insufficient_privilege;
 end if;

 if p_symbol is not null or p_following is not null then
  if p_symbol is null or p_following is null
   or p_symbol not in ('NVDA', 'AMD', 'MSFT', 'TSM', 'IVV', 'VTI', 'QQQ', 'CIBR', '0050', 'QQQM') then
   raise invalid_parameter_value;
  end if;

  if p_following then
   insert into private.member_official_news_follows (user_id, symbol)
   values (member_id, p_symbol)
   on conflict (user_id, symbol) do nothing;
  else
   delete from private.member_official_news_follows
   where user_id = member_id and symbol = p_symbol;
  end if;
 end if;

 return jsonb_build_object('symbols', coalesce((
  select jsonb_agg(f.symbol order by f.symbol)
  from private.member_official_news_follows f where f.user_id = member_id
 ), '[]'::jsonb));
end;
$$;

revoke all on function public.member_official_news_follows(text, boolean) from public, anon, authenticated;
grant execute on function public.member_official_news_follows(text, boolean) to authenticated;

commit;
