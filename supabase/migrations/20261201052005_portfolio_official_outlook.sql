-- Daily observations of public official calendars. No member data is added or changed.
begin;

create extension if not exists http with schema extensions;
create extension if not exists pg_cron;

create table private.portfolio_outlook_source_observations (
 source_id text not null,
 checked_at timestamptz not null,
 day date not null,
 name text not null,
 market text not null check (market in ('US', 'TW')),
 url text not null,
 status text not null check (status in ('ok', 'unavailable')),
 primary key (source_id, checked_at),
 check (day = (checked_at at time zone 'Asia/Taipei')::date)
);

create index portfolio_outlook_source_day_idx
 on private.portfolio_outlook_source_observations (day desc);
create index portfolio_outlook_source_success_idx
 on private.portfolio_outlook_source_observations (source_id, checked_at desc) where status = 'ok';

create table private.portfolio_outlook_event_revisions (
 source_id text not null,
 event_id text not null,
 checked_at timestamptz not null,
 local_date date not null,
 event jsonb not null,
 primary key (source_id, event_id, checked_at),
 foreign key (source_id, checked_at)
  references private.portfolio_outlook_source_observations (source_id, checked_at)
);

create index portfolio_outlook_event_observation_idx
 on private.portfolio_outlook_event_revisions (source_id, checked_at);

alter table private.portfolio_outlook_source_observations enable row level security;
alter table private.portfolio_outlook_event_revisions enable row level security;

revoke all on private.portfolio_outlook_source_observations, private.portfolio_outlook_event_revisions
 from public, anon, authenticated, service_role;
grant select on private.portfolio_outlook_source_observations, private.portfolio_outlook_event_revisions
 to authenticated;

create policy portfolio_outlook_source_read on private.portfolio_outlook_source_observations
 for select to authenticated
 using ((select auth.uid()) is not null and (select private.verified_member()) and (select private.has_portfolio_research_access()));
create policy portfolio_outlook_event_read on private.portfolio_outlook_event_revisions
 for select to authenticated
 using ((select auth.uid()) is not null and (select private.verified_member()) and (select private.has_portfolio_research_access()));

create function private.store_portfolio_outlook(p_sources jsonb)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  source_doc jsonb;
  source_id text;
  source_market text;
  source_host text;
  source_status text;
  event_doc jsonb;
  event_documents jsonb;
  revisions jsonb;
  observed_at timestamptz;
  observed_day date;
  latest private.portfolio_outlook_source_observations%rowtype;
  sources_written integer := 0;
  events_written integer := 0;
 begin
  if jsonb_typeof(p_sources) is distinct from 'array' or octet_length(p_sources::text) > 4000000 then
   raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_sources) not between 1 and 4 or (
   select count(distinct value->>'id') from jsonb_array_elements(p_sources)
  ) <> jsonb_array_length(p_sources) then
   raise invalid_parameter_value;
  end if;

  -- Serialize the comparison and insert so retrying the same payload cannot create versions.
  perform pg_advisory_xact_lock(hashtextextended('private.store_portfolio_outlook', 0));
  observed_at := clock_timestamp();
  observed_day := (observed_at at time zone 'Asia/Taipei')::date;

  for source_doc in select value from jsonb_array_elements(p_sources) loop
   source_id := source_doc->>'id';
   source_market := case when source_id in ('us-bls', 'us-fed') then 'US' else 'TW' end;
   source_host := case source_id
    when 'us-bls' then 'www.bls.gov'
    when 'us-fed' then 'www.federalreserve.gov'
    when 'tw-dgbas' then 'eng.stat.gov.tw'
    when 'tw-cbc' then 'www.cbc.gov.tw'
   end;
   source_status := source_doc->>'status';
   event_documents := source_doc->'events';
   revisions := '[]'::jsonb;

   if source_host is null or (source_doc->>'market' = source_market
    and jsonb_typeof(source_doc->'name') = 'string'
    and char_length(btrim(source_doc->>'name')) between 1 and 200
    and jsonb_typeof(source_doc->'url') = 'string'
    and source_doc->>'url' like 'https://' || source_host || '/%'
    and char_length(source_doc->>'url') <= 1000
    and source_status in ('ok', 'unavailable')
    and jsonb_typeof(event_documents) = 'array'
   ) is not true then
    raise invalid_parameter_value;
   end if;

   -- Invalid results from one source leave its last good events intact.
   if source_status = 'ok' then
    begin
     if jsonb_array_length(event_documents) > 500 or (
      select count(distinct value->>'id') from jsonb_array_elements(event_documents)
     ) <> jsonb_array_length(event_documents) then
      raise invalid_parameter_value;
     end if;

     for event_doc in select value from jsonb_array_elements(event_documents) loop
      if (
       jsonb_typeof(event_doc->'id') = 'string'
       and char_length(btrim(event_doc->>'id')) between 1 and 240
       and event_doc->>'market' = source_market
       and event_doc->>'kind' in ('inflation', 'labor', 'policy', 'growth', 'trade')
       and jsonb_typeof(event_doc->'title'->'en') = 'string'
       and char_length(btrim(event_doc->'title'->>'en')) between 1 and 300
       and jsonb_typeof(event_doc->'title'->'zh') = 'string'
       and char_length(btrim(event_doc->'title'->>'zh')) between 1 and 300
       and event_doc->>'localDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       and event_doc->>'timeZone' = case when source_market = 'US' then 'America/New_York' else 'Asia/Taipei' end
       and event_doc->>'status' in ('scheduled', 'time-tbd', 'released', 'rescheduled', 'cancelled')
       and event_doc->'source'->>'id' = source_id
       and jsonb_typeof(event_doc->'source'->'name') = 'string'
       and char_length(btrim(event_doc->'source'->>'name')) between 1 and 200
       and jsonb_typeof(event_doc->'source'->'url') = 'string'
       and event_doc->'source'->>'url' like 'https://' || source_host || '/%'
       and char_length(event_doc->'source'->>'url') <= 1000
       and coalesce(jsonb_typeof(event_doc->'period'), 'null') in ('null', 'string')
       and coalesce(char_length(event_doc->>'period'), 0) <= 120
       and coalesce(jsonb_typeof(event_doc->'prior'), 'null') in ('null', 'string')
       and coalesce(char_length(event_doc->>'prior'), 0) <= 120
       and coalesce(jsonb_typeof(event_doc->'actual'), 'null') in ('null', 'string')
       and coalesce(char_length(event_doc->>'actual'), 0) <= 120
       and coalesce(jsonb_typeof(event_doc->'scenario'), 'null') in ('null', 'object')
       and coalesce(octet_length((event_doc->'scenario')::text), 0) <= 4600
       and not event_doc ? 'sourceUnconfirmed'
       and octet_length(event_doc::text) <= 7500
      ) is not true then
       raise invalid_parameter_value;
      end if;
      if (event_doc->>'localDate')::date not between date '2000-01-01' and date '2100-01-01' then
       raise invalid_parameter_value;
      end if;
      if event_doc->>'startsAt' is not null then
       if event_doc->>'startsAt' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
        or ((event_doc->>'startsAt')::timestamptz at time zone (event_doc->>'timeZone'))::date
         <> (event_doc->>'localDate')::date then
        raise invalid_parameter_value;
       end if;
      end if;
     end loop;

     select coalesce(jsonb_agg(effective.event), '[]'::jsonb) into revisions
     from jsonb_array_elements(event_documents) incoming
     left join lateral (
      select e.event from private.portfolio_outlook_event_revisions e
      where e.source_id = source_doc->>'id' and e.event_id = incoming.value->>'id'
      order by e.checked_at desc limit 1
     ) previous on true
     cross join lateral (
      select case when previous.event->>'localDate' = incoming.value->>'localDate'
        and previous.event->>'period' is not distinct from incoming.value->>'period'
        and incoming.value->>'status' in ('scheduled', 'time-tbd', 'released')
       then incoming.value
        || case when incoming.value->>'prior' is null and previous.event->>'prior' is not null
         then jsonb_build_object('prior', previous.event->>'prior') else '{}'::jsonb end
        || case when previous.event->>'status' = 'released'
          and (incoming.value->>'status' <> 'released'
           or (incoming.value->>'actual' is null and previous.event->>'actual' is not null))
         then jsonb_build_object('status', 'released', 'actual', previous.event->>'actual',
          'source', previous.event->'source',
          'startsAt', coalesce(incoming.value->>'startsAt', previous.event->>'startsAt'))
         else '{}'::jsonb end
       else incoming.value end as event
     ) effective
     where previous.event is distinct from effective.event;

     -- Silence in a successful update is not a verified cancellation. Keep the date
     -- for audit and make loss of source confirmation explicit for upcoming events.
     with current_events as (
      select distinct on (e.event_id) e.event_id, e.local_date, e.event
      from private.portfolio_outlook_event_revisions e
      where e.source_id = source_doc->>'id'
      order by e.event_id, e.checked_at desc
     )
     select revisions || coalesce(jsonb_agg(e.event || '{"sourceUnconfirmed":true}'::jsonb), '[]'::jsonb)
     into revisions
     from current_events e
     where e.event->>'status' in ('scheduled', 'time-tbd', 'rescheduled')
      and not e.event ? 'sourceUnconfirmed'
      and e.local_date <= observed_day + 32
      and case when e.event->>'startsAt' is not null then (e.event->>'startsAt')::timestamptz > observed_at
       else e.local_date >= (observed_at at time zone (e.event->>'timeZone'))::date end
      and not exists (
       select 1 from jsonb_array_elements(event_documents) incoming where incoming.value->>'id' = e.event_id
      );
    exception when data_exception then
     source_status := 'unavailable';
     revisions := '[]'::jsonb;
    end;
   end if;

   select o.* into latest from private.portfolio_outlook_source_observations o
   where o.source_id = source_doc->>'id' order by o.checked_at desc limit 1;
   if latest.day is distinct from observed_day or latest.status is distinct from source_status
    or latest.name is distinct from source_doc->>'name' or latest.url is distinct from source_doc->>'url'
    or jsonb_array_length(revisions) > 0 then
    insert into private.portfolio_outlook_source_observations
     values (source_id, observed_at, observed_day, source_doc->>'name', source_market, source_doc->>'url', source_status);
    sources_written := sources_written + 1;
    insert into private.portfolio_outlook_event_revisions
     select source_id, incoming.value->>'id', observed_at, (incoming.value->>'localDate')::date, incoming.value
     from jsonb_array_elements(revisions) incoming;
    events_written := events_written + jsonb_array_length(revisions);
   end if;
  end loop;

  return jsonb_build_object('day', observed_day, 'sourcesWritten', sources_written, 'eventsWritten', events_written);
 end;
$$;

create function public.portfolio_outlook(p_day date default null)
 returns jsonb language plpgsql stable security invoker set search_path = '' as $$
 declare
  today date := (now() at time zone 'Asia/Taipei')::date;
  target_day date := coalesce(p_day, today);
  cutoff timestamptz := (target_day + 1)::timestamp at time zone 'Asia/Taipei';
  result jsonb;
 begin
  if auth.uid() is null or private.verified_member() is not true
   or private.has_portfolio_research_access() is not true then
   raise insufficient_privilege;
  end if;
  if target_day not between date '2000-01-01' and today then
   raise invalid_parameter_value;
  end if;

  with sources as (
   select distinct on (o.source_id) o.*
   from private.portfolio_outlook_source_observations o
   where o.checked_at < cutoff
   order by o.source_id, o.checked_at desc
  ), successes as (
   select o.source_id, max(o.checked_at) as last_success_at
   from private.portfolio_outlook_source_observations o
   where o.status = 'ok' and o.checked_at < cutoff
   group by o.source_id
  ), latest_events as (
   select distinct on (e.source_id, e.event_id) e.*
   from private.portfolio_outlook_event_revisions e
   where e.checked_at < cutoff
   order by e.source_id, e.event_id, e.checked_at desc
  ), days as (
   select distinct o.day
   from private.portfolio_outlook_source_observations o
   where o.day <= today
   order by o.day desc limit 366
  )
  select jsonb_build_object(
   'day', target_day,
   'events', coalesce((
    select jsonb_agg(
     case when earlier.event is null then e.event else e.event || jsonb_build_object(
      'previousLocalDate', earlier.local_date, 'previousStartsAt', earlier.event->'startsAt',
      'status', case when e.event->>'status' in ('scheduled', 'time-tbd') then 'rescheduled' else e.event->>'status' end
     ) end
     order by e.local_date, e.event->>'startsAt', e.source_id, e.event_id
    )
    from latest_events e
    left join lateral (
     select prior.event, prior.local_date
     from private.portfolio_outlook_event_revisions prior
     where prior.source_id = e.source_id and prior.event_id = e.event_id and prior.checked_at < e.checked_at
      and (prior.local_date <> e.local_date or (e.event->>'startsAt' is not null
       and prior.event->>'startsAt' is not null and prior.event->>'startsAt' <> e.event->>'startsAt'))
     order by prior.checked_at desc limit 1
    ) earlier on true
    where e.local_date between target_day - 60 and target_day + 32
   ), '[]'::jsonb),
   'sources', coalesce((
    select jsonb_agg(jsonb_build_object('id', s.source_id, 'name', s.name, 'market', s.market, 'url', s.url,
     'status', s.status, 'checkedAt', s.checked_at, 'lastSuccessAt', g.last_success_at) order by s.source_id)
    from sources s left join successes g on g.source_id = s.source_id
   ), '[]'::jsonb),
   'availableDays', coalesce((select jsonb_agg(d.day order by d.day desc) from days d), '[]'::jsonb)
  ) into result;

  return result;
 end;
$$;

revoke all on function private.store_portfolio_outlook(jsonb), public.portfolio_outlook(date)
 from public, anon, authenticated, service_role;
grant execute on function public.portfolio_outlook(date) to authenticated;

-- A first-party public feed allows the database's owner-executed job to run without a Worker service secret.
create function private.refresh_portfolio_outlook()
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  response extensions.http_response;
  feed jsonb;
  generated_at timestamptz;
  checked_at timestamptz := clock_timestamp();
 begin
  if not pg_try_advisory_xact_lock(hashtextextended('private.refresh_portfolio_outlook', 0)) then
   return jsonb_build_object('status', 'already-running');
  end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '20000');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '5000');
  begin
   select * into response from extensions.http_get('https://quantpathlabs.com/api/official-portfolio-outlook-feed');
  exception when others then
   raise exception 'Official outlook endpoint could not be reached';
  end;
  if response.status is distinct from 200 or response.content is null or octet_length(response.content) > 4000000 then
   raise exception 'Official outlook endpoint returned HTTP % or an invalid body size', response.status;
  end if;
  begin
   feed := response.content::jsonb;
   generated_at := (feed->>'generatedAt')::timestamptz;
   if generated_at is null or generated_at not between checked_at - interval '20 minutes' and clock_timestamp() + interval '2 minutes'
    or jsonb_typeof(feed->'sources') is distinct from 'array' then
    raise invalid_parameter_value;
   end if;
   if jsonb_array_length(feed->'sources') <> 4 then
    raise invalid_parameter_value;
   end if;
   return private.store_portfolio_outlook(feed->'sources');
  exception when data_exception then
   raise exception 'Official outlook feed failed freshness or schema validation';
  end;
 end;
$$;
revoke all on function private.refresh_portfolio_outlook() from public, anon, authenticated, service_role;

select cron.schedule('quantpath_portfolio_official_outlook', '10 0,12 * * *',
 $job$select private.refresh_portfolio_outlook();$job$);

commit;
