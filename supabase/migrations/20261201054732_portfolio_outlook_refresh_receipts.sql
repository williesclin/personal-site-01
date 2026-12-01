-- Preserve proof of each scheduled check, even when the feed has no new versions.
begin;

create table private.portfolio_outlook_refresh_receipts (
 id bigint generated always as identity primary key,
 started_at timestamptz not null,
 finished_at timestamptz not null,
 backend_pid integer not null,
 status text not null check (status in ('completed', 'already-running')),
 result jsonb not null check (jsonb_typeof(result) = 'object')
);

alter table private.portfolio_outlook_refresh_receipts enable row level security;
revoke all on private.portfolio_outlook_refresh_receipts from public, anon, authenticated, service_role;
revoke all on sequence private.portfolio_outlook_refresh_receipts_id_seq from public, anon, authenticated, service_role;

create function private.refresh_portfolio_outlook_with_receipt()
 returns void language plpgsql security invoker set search_path = '' as $$
 declare
  check_started_at timestamptz := clock_timestamp();
  outcome jsonb;
 begin
  -- Let exceptions reach pg_cron so it retains a failed run and its diagnostic.
  outcome := private.refresh_portfolio_outlook();
  insert into private.portfolio_outlook_refresh_receipts (started_at, finished_at, backend_pid, status, result)
  values (check_started_at, clock_timestamp(), pg_backend_pid(), coalesce(outcome->>'status', 'completed'), outcome);
 end;
$$;
revoke all on function private.refresh_portfolio_outlook_with_receipt() from public, anon, authenticated, service_role;

select cron.schedule('quantpath_portfolio_official_outlook', '10 0,12 * * *',
 $job$select private.refresh_portfolio_outlook_with_receipt();$job$);

commit;
