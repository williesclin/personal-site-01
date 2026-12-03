-- Store public-listing editorial checks separately from source ingestion and member data.
begin;

create table private.news_editorial_daily_receipts (
  day date primary key,
  checked_at timestamptz not null,
  issuer_count integer not null check (issuer_count >= 0),
  checked_issuers integer not null check (checked_issuers between 0 and issuer_count),
  listing_count integer not null check (listing_count >= issuer_count),
  checked_listings integer not null check (checked_listings between checked_issuers and listing_count),
  source_failures integer not null check (source_failures >= 0),
  drafts integer not null check (drafts between 0 and 200),
  published integer not null check (published between 0 and 200),
  corrections integer not null check (corrections between 0 and 200),
  revision text check (revision ~ '^[0-9a-f]{7,64}$'),
  checks jsonb not null check (jsonb_typeof(checks) = 'array')
);

alter table private.news_editorial_daily_receipts enable row level security;
revoke all on private.news_editorial_daily_receipts from public, anon, authenticated, service_role;

create function public.record_news_editorial_daily_receipt(
  p_day date,
  p_checked_at timestamptz,
  p_checks jsonb,
  p_drafts integer default 0,
  p_published integer default 0,
  p_updates integer default 0,
  p_revision text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  check_symbol text;
  check_market text;
  listing_at timestamptz;
  editorial_midnight timestamptz;
  pending_checks jsonb[] := '{}';
  listing_keys text[] := '{}';
  normalized_checks jsonb;
  issuers integer;
  checked integer;
  listings integer;
  listings_checked integer;
  failures integer;
  current_receipt private.news_editorial_daily_receipts%rowtype;
  outcome text;
begin
  if p_day is null or not isfinite(p_day) or p_checked_at is null or not isfinite(p_checked_at)
     or p_checked_at > statement_timestamp() + interval '5 minutes'
     or p_drafts is null or p_drafts not between 0 and 200
     or p_published is null or p_published not between 0 and 200
     or p_updates is null or p_updates not between 0 and 200
     or (p_revision is not null and p_revision !~ '^[0-9a-f]{7,64}$')
     or (p_published + p_updates > 0 and p_revision is null)
     or jsonb_typeof(p_checks) is distinct from 'array' then
    raise invalid_parameter_value using message = 'Invalid editorial receipt';
  end if;
  editorial_midnight := p_day::timestamp at time zone 'Asia/Taipei';
  if p_checked_at < editorial_midnight or p_checked_at >= editorial_midnight + interval '2 days'
     or jsonb_array_length(p_checks) > 128 or octet_length(p_checks::text) > 32768 then
    raise invalid_parameter_value using message = 'Editorial timestamp or scope is out of bounds';
  end if;

  for item in select value from jsonb_array_elements(p_checks)
  loop
    if jsonb_typeof(item) is distinct from 'object' then
      raise invalid_parameter_value using message = 'Invalid listing check';
    end if;
    if item - array['market','symbol','status','checkedAt'] <> '{}'::jsonb
       or jsonb_typeof(item->'symbol') is distinct from 'string'
       or coalesce(item->>'symbol', '') !~ '^[A-Z0-9.]{1,12}$'
       or coalesce(item->>'market', '') not in ('TW','US')
       or coalesce(item->>'status', '') not in ('new-item','no-new-item','next-confirmed','source-failed')
       or coalesce(item->>'checkedAt','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]([.][0-9]{1,6})?(Z|[+-][0-9]{2}:[0-9]{2})$' then
      raise invalid_parameter_value using message = 'Invalid listing check';
    end if;

    check_symbol := item->>'symbol';
    check_market := item->>'market';
    listing_at := (item->>'checkedAt')::timestamptz;
    if listing_at < editorial_midnight or listing_at > p_checked_at
       or check_market || ':' || check_symbol = any(listing_keys)
       or not exists (
        select 1 from private.official_company_news_instruments i
        where i.symbol = check_symbol and i.listing_market = check_market
       ) then
      raise invalid_parameter_value using message = 'Unknown, duplicate or out-of-period listing check';
    end if;
    listing_keys := array_append(listing_keys, check_market || ':' || check_symbol);
    pending_checks := array_append(pending_checks, item || jsonb_build_object(
      'checkedAt', to_char(listing_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
    ));
  end loop;

  select coalesce(jsonb_agg(entry order by entry->>'market', entry->>'symbol'), '[]'::jsonb)
    into normalized_checks from unnest(pending_checks) checks(entry);
  select count(distinct case when i.symbol = '2330' then 'TSM' else i.symbol end), count(*)
    into issuers, listings from private.official_company_news_instruments i;
  -- The issuer/fund total counts TSMC once; either successful listing establishes issuer coverage.
  -- Source failures are listing-level; a missing check is neither a success nor a recorded failure.
  select count(distinct case when i.symbol = '2330' then 'TSM' else i.symbol end)
      filter (where entry->>'status' <> 'source-failed'),
    count(*) filter (where entry->>'status' <> 'source-failed'),
    count(*) filter (where entry->>'status' = 'source-failed')
    into checked, listings_checked, failures
  from jsonb_array_elements(normalized_checks) checks(entry)
  join private.official_company_news_instruments i on i.symbol = entry->>'symbol';

  insert into private.news_editorial_daily_receipts as old
    (day, checked_at, issuer_count, checked_issuers, listing_count, checked_listings, source_failures, drafts, published, corrections, revision, checks)
    values (p_day, p_checked_at, issuers, checked, listings, listings_checked, failures, p_drafts, p_published, p_updates, p_revision, normalized_checks)
    on conflict (day) do update set
      checked_at = excluded.checked_at, issuer_count = excluded.issuer_count, checked_issuers = excluded.checked_issuers,
      listing_count = excluded.listing_count, checked_listings = excluded.checked_listings,
      source_failures = excluded.source_failures, drafts = excluded.drafts, published = excluded.published,
      corrections = excluded.corrections, revision = excluded.revision, checks = excluded.checks
    where excluded.checked_at > old.checked_at
    returning * into current_receipt;
  if found then
    outcome := 'recorded';
  else
    select * into strict current_receipt from private.news_editorial_daily_receipts where day = p_day;
    if current_receipt.checked_at = p_checked_at then
      if (current_receipt.drafts, current_receipt.published, current_receipt.corrections,
          current_receipt.revision, current_receipt.checks) is distinct from
         (p_drafts, p_published, p_updates, p_revision, normalized_checks) then
        raise invalid_parameter_value using message = 'Editorial receipt timestamp already records different results';
      end if;
      outcome := 'unchanged';
    else
      outcome := 'stale';
    end if;
  end if;

  return jsonb_build_object(
    'status', outcome, 'day', current_receipt.day, 'checkedAt', current_receipt.checked_at,
    'issuers', current_receipt.issuer_count, 'checked', current_receipt.checked_issuers,
    'listingsTotal', current_receipt.listing_count, 'listingsChecked', current_receipt.checked_listings,
    'sourceFailures', current_receipt.source_failures, 'drafts', current_receipt.drafts,
    'published', current_receipt.published, 'updates', current_receipt.corrections,
    'revision', current_receipt.revision
  );
end;
$$;

create function public.news_editorial_daily_status(p_limit integer default 14)
  returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if private.is_admin() is distinct from true then
    raise insufficient_privilege using message = 'Editorial receipts require administrator access';
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'day', day, 'checkedAt', checked_at, 'issuers', issuer_count, 'checked', checked_issuers,
      'listingsTotal', listing_count, 'listingsChecked', checked_listings,
      'sourceFailures', source_failures, 'drafts', drafts, 'published', published,
      'updates', corrections, 'revision', revision, 'checks', checks
    ) order by day desc), '[]'::jsonb)
    from (
      select day, checked_at, issuer_count, checked_issuers, listing_count, checked_listings, source_failures, drafts,
        published, corrections, revision, checks
      from private.news_editorial_daily_receipts
      order by day desc
      limit least(greatest(coalesce(p_limit, 14), 1), 28)
    ) recent
  );
end;
$$;

revoke all on function public.record_news_editorial_daily_receipt(date,timestamptz,jsonb,integer,integer,integer,text),
  public.news_editorial_daily_status(integer) from public, anon, authenticated, service_role;
grant execute on function public.record_news_editorial_daily_receipt(date,timestamptz,jsonb,integer,integer,integer,text) to service_role;
grant execute on function public.news_editorial_daily_status(integer) to authenticated;

commit;
