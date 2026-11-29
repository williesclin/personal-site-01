-- QuantPath member database. The Worker encrypts provider keys before calling this RPC.
begin;

create table private.portfolio_openai_keys (
 user_id uuid primary key references auth.users(id) on delete cascade,
 ciphertext text not null check (length(ciphertext) between 44 and 512 and ciphertext ~ '^v1:[A-Za-z0-9+/]{16}:[A-Za-z0-9+/]+={0,2}$'),
 updated_at timestamptz not null default now(),
 next_request_at timestamptz not null default '-infinity'
);

alter table private.portfolio_openai_keys enable row level security;
create policy own_portfolio_openai_key on private.portfolio_openai_keys for all to authenticated
 using (user_id = (select auth.uid()) and (select private.verified_member()))
 with check (user_id = (select auth.uid()) and (select private.verified_member()));
revoke all on private.portfolio_openai_keys from public, anon, authenticated;
grant select, insert, update, delete on private.portfolio_openai_keys to authenticated;

create function public.portfolio_openai_connection(p_action text, p_ciphertext text default null)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := auth.uid();
  encrypted_key text;
 begin
  if member_id is null or not private.verified_member() then
   raise insufficient_privilege;
  end if;

  case p_action
   when 'status' then
    return jsonb_build_object('status', case when exists (
     select 1 from private.portfolio_openai_keys where user_id = member_id
    ) then 'connected' else 'disconnected' end);
   when 'save' then
    insert into private.portfolio_openai_keys (user_id, ciphertext) values (member_id, p_ciphertext)
    on conflict (user_id) do update set ciphertext = excluded.ciphertext, updated_at = now();
    return jsonb_build_object('status', 'connected');
   when 'remove' then
    delete from private.portfolio_openai_keys where user_id = member_id;
    return jsonb_build_object('status', 'disconnected');
   when 'claim' then
    update private.portfolio_openai_keys set next_request_at = now() + interval '45 seconds'
    where user_id = member_id and next_request_at <= now()
    returning ciphertext into encrypted_key;
    if encrypted_key is not null then
     return jsonb_build_object('status', 'ready', 'envelope', encrypted_key);
    end if;
    return jsonb_build_object('status', case when exists (
     select 1 from private.portfolio_openai_keys where user_id = member_id
    ) then 'rate-limited' else 'disconnected' end);
   else
    raise invalid_parameter_value;
  end case;
 end;
$$;

revoke all on function public.portfolio_openai_connection(text, text) from public, anon, authenticated;
grant execute on function public.portfolio_openai_connection(text, text) to authenticated;

commit;
