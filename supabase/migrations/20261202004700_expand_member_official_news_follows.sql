-- Apply to the QuantPath member database after member_official_news_follows.
begin;

create function private.official_news_follow_symbols()
 returns text[] language sql immutable set search_path = '' as $$
 select array[
  '0050','006208','2317','2382','2454','3711','ADBE','ADI','ADSK','AI','AMAT','AMD',
  'AMZN','ANET','ASML','AVGO','BND','CDNS','CIBR','CRM','CRWD','CSCO','DDOG','DELL',
  'DLR','EQIX','ETN','EWJ','EZU','FTNT','GOOGL','HPE','IAU','IBM','INTC','ITOT',
  'IVV','IXUS','KLAC','LRCX','MCHP','MDB','META','MPWR','MRVL','MSFT','MU','NOW',
  'NTAP','NVDA','ON','ORCL','P','PANW','PATH','PLTR','PTC','QCOM','QQQ','QQQM',
  'SGOV','SMCI','SMH','SNOW','SNPS','SOUN','TER','TSM','VRT','VTI','WDAY','ZS'
 ]::text[];
$$;

revoke all on function private.official_news_follow_symbols() from public, anon, authenticated;
grant execute on function private.official_news_follow_symbols() to authenticated;

-- The finite list and the existing owner/symbol primary key bound each owner to
-- 72 rows, including simultaneous additions and direct writes under RLS.
alter table private.member_official_news_follows
 drop constraint member_official_news_follows_symbol_check,
 add constraint member_official_news_follows_symbol_check
  check (symbol = any (private.official_news_follow_symbols()));

create or replace function public.member_official_news_follows(p_symbol text default null, p_following boolean default null)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 member_id uuid := auth.uid();
 symbol_key text := case when p_symbol = '2330' then 'TSM' else p_symbol end;
begin
 if member_id is null or not private.verified_member() then
  raise insufficient_privilege;
 end if;

 if p_symbol is not null or p_following is not null then
  if symbol_key is null or p_following is null or not (symbol_key = any (private.official_news_follow_symbols())) then
   raise invalid_parameter_value;
  end if;

  if p_following then
   insert into private.member_official_news_follows (user_id, symbol)
   values (member_id, symbol_key)
   on conflict (user_id, symbol) do nothing;
  else
   delete from private.member_official_news_follows
   where user_id = member_id and symbol = symbol_key;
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
