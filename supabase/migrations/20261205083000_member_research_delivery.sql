begin;

-- The public article and membership pools keep their own publication approvals.
-- Once approved here, a listing contributes a single discovery slot regardless
-- of alternate IDs or languages. Market reports are distinct by venue and subject.
create function private.portfolio_edition_discovery_key(
 p_kind text,p_market text,p_symbol text,p_translations jsonb,p_report_id text
)
 returns text language sql immutable strict security invoker set search_path = '' as $$
 select case when p_kind<>'market' then 'listing:'||p_market||':'||p_symbol
  else 'market:'||p_market||':'||coalesce(nullif(regexp_replace(lower(coalesce(
   p_translations#>>'{en,title}',p_translations#>>'{zh-hant,title}',p_translations#>>'{ja,title}',
   p_translations#>>'{ko,title}',p_translations#>>'{es,title}')),'[[:space:][:punct:]]+','','g'),''),p_report_id)
  end
$$;

create function private.portfolio_edition_candidate_pool(p_day date)
 returns table(report_id text,kind text,market text,symbol text,published_at timestamptz,discovery_key text)
 language sql stable security invoker set search_path = '' as $$
 select r.report_id,r.kind,r.market,r.symbol,r.published_at,
  private.portfolio_edition_discovery_key(r.kind,coalesce(r.market,'GLOBAL'),coalesce(r.symbol,''),r.translations,r.report_id)
 from private.portfolio_research_edition_reports r
 where r.edition_day=p_day
  and r.published_at>=p_day::timestamp at time zone 'Asia/Taipei'
  and r.published_at<(p_day+1)::timestamp at time zone 'Asia/Taipei'
$$;

-- Both selection and availability apply the same canonical row choice.
create function private.portfolio_edition_unique_candidates(p_day date)
 returns table(report_id text,kind text,market text,symbol text,published_at timestamptz,discovery_key text)
 language sql stable security invoker set search_path = '' as $$
 select distinct on (r.discovery_key) r.report_id,r.kind,r.market,r.symbol,r.published_at,r.discovery_key
 from private.portfolio_edition_candidate_pool(p_day) r
 order by r.discovery_key,r.published_at,r.report_id
$$;

-- A dated archived source must resolve to this listing. Clean EDGAR document
-- links may also qualify for a registered CIK, with a concrete accession and
-- file path. Hosts, encoded paths, userinfo and redirect arguments do not qualify.
create function private.portfolio_edition_primary_source(p_market text,p_symbol text,p_day date,p_source jsonb)
 returns boolean language sql stable security invoker set search_path = '' as $$
 with link as (
  select p_source->>'url' as url,p_source->>'date' as source_day,
   substring(p_source->>'url' from '^https://www\.sec\.gov/Archives/edgar/data/([1-9][0-9]{0,9})/[0-9]{18}/[A-Za-z0-9][A-Za-z0-9._-]{0,180}\.(?:htm|html|xml|txt|pdf)$') as cik
 )
 select exists (
  select 1 from link l
  where l.source_day ~ '^\d{4}-\d{2}-\d{2}$' and l.source_day<=p_day::text
   and (
    exists (
     select 1 from private.official_company_news_events e
     where e.symbols @> array[p_symbol]
      and (e.source_id like 'twse%' and p_market='TW' or e.source_id like 'sec-%' and p_market='US')
      and e.event->>'publishedOn'=l.source_day and e.event->>'url'=l.url
      and e.event->>'kind'<>'fund-calendar'
    ) or (
     p_market='US' and l.cik is not null and exists (
      select 1 from private.official_company_news_sources s
      where s.source_id in ('sec-'||lpad(l.cik,10,'0'),'sec-fund-'||lpad(l.cik,10,'0'))
       and s.symbols @> array[p_symbol]
     )
    )
   )
 )
$$;

-- Persist the evidence-policy cutoff so older saved reviews remain readable.
create table private.portfolio_edition_evidence_policy (
 version text primary key check (version='primary-source-v1'),
 activated_at timestamptz not null default clock_timestamp()
);
alter table private.portfolio_edition_evidence_policy enable row level security;
revoke all on private.portfolio_edition_evidence_policy from public,anon,authenticated,service_role;
insert into private.portfolio_edition_evidence_policy(version) values ('primary-source-v1');

-- A failed attempt contributes no completion and never overwrites a verified review.
create table private.portfolio_edition_review_attempts (
 user_id uuid not null,
 day date not null,
 market text not null,
 symbol text not null,
 outcome text not null check (outcome in ('awaiting-evidence','failed','complete')),
 verified_review_id uuid references private.portfolio_member_reviews on delete cascade,
 check ((outcome='complete')=(verified_review_id is not null)),
 attempted_at timestamptz not null default clock_timestamp(),
 primary key (user_id,day,market,symbol),
 foreign key (user_id,day,market,symbol) references private.portfolio_research_edition_reviews on delete cascade
);
alter table private.portfolio_edition_review_attempts enable row level security;
revoke all on private.portfolio_edition_review_attempts from public,anon,authenticated,service_role;

create function private.portfolio_automation_review_attempt(
 p_email text,p_day date,p_market text,p_symbol text,p_outcome text
)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := private.portfolio_chatgpt_research_member(p_email);
  recorded_at timestamptz;
 begin
  if member_id is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtextextended(member_id::text,0));
  if p_day is distinct from (clock_timestamp() at time zone 'Asia/Taipei')::date
   or coalesce(p_outcome,'') not in ('awaiting-evidence','failed') or not exists (
    select 1 from private.portfolio_research_edition_reviews s
    where s.user_id=member_id and s.day=p_day and (s.market,s.symbol)=(p_market,p_symbol)
   ) then raise invalid_parameter_value; end if;
  if exists (select 1 from private.completed_portfolio_edition_review(member_id,p_market,p_symbol,p_day)) then
   return jsonb_build_object('day',p_day,'status','already-reviewed');
  end if;
  insert into private.portfolio_edition_review_attempts as a (user_id,day,market,symbol,outcome)
  values (member_id,p_day,p_market,p_symbol,p_outcome)
  on conflict (user_id,day,market,symbol) do update set
   outcome=excluded.outcome,attempted_at=excluded.attempted_at,verified_review_id=null
  returning a.attempted_at into recorded_at;
  return jsonb_build_object('day',p_day,'status',p_outcome,'attemptedAt',recorded_at);
 end;
$$;

revoke all on function private.portfolio_edition_discovery_key(text,text,text,jsonb,text),
 private.portfolio_edition_candidate_pool(date),private.portfolio_edition_unique_candidates(date),
 private.portfolio_edition_primary_source(text,text,date,jsonb),
 private.portfolio_automation_review_attempt(text,date,text,text,text)
 from public,anon,authenticated,service_role;


create or replace function private.completed_portfolio_edition_review(
 p_member_id uuid,p_market text,p_symbol text,p_day date
)
 returns table(review_id uuid,saved_at timestamptz,locale text,review jsonb)
 language sql stable security invoker set search_path = '' as $$
 -- Earlier scheduled reviews were already saved under the existing evidence
 -- contract. Keep their history while requiring proof for all new scheduled rows.
 select r.review_id,r.saved_at,r.locale,r.review
 from private.portfolio_member_reviews r
 cross join private.portfolio_edition_evidence_policy policy
 cross join lateral (values (
  r.review->>'mode'='scheduled' and r.saved_at>=policy.activated_at
 )) evidence(new_scheduled_review)
 where r.user_id=p_member_id and (r.market,r.symbol)=(p_market,p_symbol)
  and r.saved_at>=p_day::timestamp at time zone 'Asia/Taipei'
  and r.saved_at<(p_day+1)::timestamp at time zone 'Asia/Taipei'
  and coalesce(r.review->>'stance','') not in ('','insufficient')
  and case when r.review->>'status'='reviewed' then
   coalesce(r.review->'summary'->>'en','')<>'' and coalesce(r.review->'summary'->>'zh','')<>'' and exists (
    select 1 from jsonb_array_elements_text(case when jsonb_typeof(r.review->'citations')='array'
     then r.review->'citations' else '[]'::jsonb end) citations(accession)
    where accession ~ '^\d{10}-\d{2}-\d{6}$'
   )
  when r.review->>'status'='web-reviewed' then
   r.review->>'asOf'=p_day::text and coalesce(r.review->>'findings','')<>''
   and (evidence.new_scheduled_review is distinct from true or exists (
    select 1 from private.portfolio_edition_review_attempts a
    where a.user_id=p_member_id and a.day=p_day and (a.market,a.symbol)=(p_market,p_symbol)
     and a.verified_review_id=r.review_id and a.outcome='complete'
   )) and exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(r.review->'sources')='array'
     then r.review->'sources' else '[]'::jsonb end) link
    where (evidence.new_scheduled_review is distinct from true
     or private.portfolio_edition_primary_source(r.market,r.symbol,p_day,link))
     and coalesce(link->>'url','') ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^[:space:]]*)?$'
   )
  else false end
 order by r.saved_at desc,r.review_id desc
 limit 1
$$;

create or replace function private.reconcile_portfolio_research_edition(p_member_id uuid,p_day date)
 returns void language plpgsql security invoker set search_path = '' as $$
 declare
  current_holdings jsonb;
 begin
  if p_day is distinct from (clock_timestamp() at time zone 'Asia/Taipei')::date then
   raise invalid_parameter_value;
  end if;
  if not exists (
   select 1 from public.memberships m join auth.users u on u.id=m.user_id
   where m.user_id=p_member_id and u.email_confirmed_at is not null
    and m.plan in ('research','pro') and m.status in ('active','canceling')
    and m.period_start<=now() and m.period_end>now()
  ) then raise insufficient_privilege; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_member_id::text,0));
  if p_day is distinct from (clock_timestamp() at time zone 'Asia/Taipei')::date then
   raise invalid_parameter_value;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('market',p.market,'symbol',p.symbol)
   order by p.market,p.symbol),'[]'::jsonb) into current_holdings
  from (select distinct market,symbol from private.portfolio_positions
   where user_id=p_member_id and quantity>0) p;

  insert into private.portfolio_research_editions as ed (user_id,day,holdings)
  values (p_member_id,p_day,current_holdings)
  on conflict (user_id,day) do update
   set holdings=excluded.holdings,captured_at=excluded.captured_at
   where ed.holdings is distinct from excluded.holdings;

  -- If holdings move, free only pending slots that no longer apply. A review
  -- already completed with evidence remains in the edition even after a sale.
  delete from private.portfolio_research_edition_reviews r
  where r.user_id=p_member_id and r.day=p_day
   and not exists (select 1 from jsonb_to_recordset(current_holdings) h(market text,symbol text)
    where (h.market,h.symbol)=(r.market,r.symbol))
   and not exists (select 1 from private.completed_portfolio_edition_review(p_member_id,r.market,r.symbol,p_day));

  with available_slots as (
   select slot,row_number() over (order by slot) as position from generate_series(1,5) s(slot)
   where not exists (select 1 from private.portfolio_research_edition_reviews r
    where r.user_id=p_member_id and r.day=p_day and r.slot=s.slot)
  ), progress as (
   select market,symbol,max(day) as last_day from private.portfolio_research_edition_reviews
   where user_id=p_member_id and day<p_day group by market,symbol
  ), eligible as (
   select h.market,h.symbol,row_number() over (order by p.last_day nulls first,
    md5(concat_ws(':',p_member_id::text,p_day::text,h.market,h.symbol)),h.market,h.symbol) as position
   from jsonb_to_recordset(current_holdings) h(market text,symbol text)
   left join progress p on (p.market,p.symbol)=(h.market,h.symbol)
   where not exists (select 1 from private.portfolio_research_edition_reviews r
    where r.user_id=p_member_id and r.day=p_day and (r.market,r.symbol)=(h.market,h.symbol))
  )
  insert into private.portfolio_research_edition_reviews (user_id,day,market,symbol,slot)
  select p_member_id,p_day,e.market,e.symbol,s.slot::smallint
  from eligible e join available_slots s using (position);

  -- Preserve eligible slots. Release acquired listings and surplus selections
  -- from the same subject, then fill only today's missing slots.
  with ranked as (
   select s.report_id,r.market,r.symbol,row_number() over (
    partition by r.discovery_key order by r.published_at,r.report_id
   ) as duplicates
   from private.portfolio_research_edition_selections s
   join private.portfolio_edition_candidate_pool(p_day) r using (report_id)
   where s.user_id=p_member_id and s.day=p_day
  )
  delete from private.portfolio_research_edition_selections s
  using ranked r
  where s.user_id=p_member_id and s.day=p_day and s.report_id=r.report_id
   and (r.duplicates>1 or exists (
    select 1 from jsonb_to_recordset(current_holdings) h(market text,symbol text)
    where (h.market,h.symbol)=(r.market,r.symbol)
   ));

  with available_slots as (
   select k.kind,s.slot,row_number() over (partition by k.kind order by s.slot) as position
   from (values ('stock',5),('fund',3),('market',2)) k(kind,maximum)
   cross join lateral generate_series(1,k.maximum) s(slot)
   where not exists (select 1 from private.portfolio_research_edition_selections p
    where p.user_id=p_member_id and p.day=p_day and (p.kind,p.slot)=(k.kind,s.slot))
  ), selected as (
   select r.discovery_key from private.portfolio_research_edition_selections p
   join private.portfolio_edition_candidate_pool(p_day) r using (report_id)
   where p.user_id=p_member_id and p.day=p_day
  ), eligible as (
   select r.report_id,r.kind,row_number() over (partition by r.kind order by r.published_at,r.report_id) as position
   from private.portfolio_edition_unique_candidates(p_day) r
   where not exists (select 1 from selected s where s.discovery_key=r.discovery_key)
    and not exists (select 1 from jsonb_to_recordset(current_holdings) h(market text,symbol text)
     where (h.market,h.symbol)=(r.market,r.symbol))
  )
  insert into private.portfolio_research_edition_selections (user_id,day,report_id,kind,slot)
  select p_member_id,p_day,e.report_id,e.kind,s.slot::smallint
  from eligible e join available_slots s using (kind,position);
 end;
$$;

create or replace function private.member_report_availability(p_day date, p_prepare boolean, p_locale text)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  viewer uuid := auth.uid();
  edition jsonb;
  availability jsonb;
  staged_reviews jsonb;
  target_day date;
 begin
  if viewer is null then raise insufficient_privilege; end if;
  edition := public.portfolio_research_edition(p_day, p_prepare, p_locale);
  if edition->>'status' is distinct from 'ready' then return edition; end if;
  target_day := (edition->>'day')::date;

  with approved as (
   select r.kind,count(*) as published,count(*) filter (where exists (
    select 1 from jsonb_to_recordset(e.holdings) h(market text,symbol text)
    where (h.market,h.symbol)=(r.market,r.symbol)
   )) as excluded_holdings
   from private.portfolio_edition_unique_candidates(target_day) r
   join private.portfolio_research_editions e on e.day=target_day and e.user_id=viewer
   group by r.kind
  )
  select jsonb_object_agg(k.kind,jsonb_build_object('published',coalesce(a.published,0),
   'excludedHoldings',coalesce(a.excluded_holdings,0)))
   into availability
   from (values ('stock'),('fund'),('market')) k(kind) left join approved a on a.kind=k.kind;
  select coalesce(jsonb_agg(r.value || jsonb_strip_nulls(jsonb_build_object(
    'stage',case when r.value->>'status'='complete' then 'complete'
      when a.outcome in ('awaiting-evidence','failed') then a.outcome else 'scheduled' end,
    'attemptedAt',a.attempted_at
   )) order by r.slot),'[]'::jsonb)
  into staged_reviews
  from jsonb_array_elements(edition->'reviews') with ordinality r(value,slot)
  left join private.portfolio_edition_review_attempts a on a.user_id=viewer and a.day=target_day
   and (a.market,a.symbol)=(r.value->>'market',r.value->>'symbol');
  return edition||jsonb_build_object('availability',availability,'reviews',staged_reviews);
 end;
$$;

create or replace function private.portfolio_automation_review_scope(p_email text, p_prepare boolean default false)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := private.portfolio_chatgpt_research_member(p_email);
  today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
  snapshot jsonb;
  worklist jsonb;
  assigned integer;
  completed integer;
  counts jsonb;
 begin
  if member_id is null then raise insufficient_privilege; end if;
  if p_prepare then
   perform private.reconcile_portfolio_research_edition(member_id,today);
  end if;

  select e.holdings into snapshot from private.portfolio_research_editions e
  where e.user_id=member_id and e.day=today;
  if not found then
   return jsonb_build_object('day',today,'status','not-created','assigned',0,'completed',0,'worklist','[]'::jsonb);
  end if;

  select count(*)::integer,count(r.review_id)::integer,
   coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('market',s.market,'symbol',s.symbol,
    'status',case when r.review_id is null then 'pending' else 'complete' end,
    'stage',case when r.review_id is not null then 'complete'
     when a.outcome in ('awaiting-evidence','failed') then a.outcome else 'scheduled' end,
    'savedAt',r.saved_at,'attemptedAt',a.attempted_at)) order by s.slot),'[]'::jsonb)
  into assigned,completed,worklist
  from private.portfolio_research_edition_reviews s
  left join lateral private.completed_portfolio_edition_review(member_id,s.market,s.symbol,today) r on true
  left join private.portfolio_edition_review_attempts a using (user_id,day,market,symbol)
  where s.user_id=member_id and s.day=today;

  select jsonb_object_agg(l.kind,jsonb_build_object('required',l.maximum,'available',c.available,
   'selected',d.selected,'missing',greatest(0,l.maximum-d.selected)))
  into counts
  from (values ('stock',5),('fund',3),('market',2)) l(kind,maximum)
  cross join lateral (
   select count(*) as available from private.portfolio_edition_unique_candidates(today) r
   where r.kind=l.kind
    and not exists(
     select 1 from jsonb_to_recordset(snapshot) h(market text,symbol text)
     where (h.market,h.symbol)=(r.market,r.symbol)
    )
  ) c
  cross join lateral (
   select count(*) as selected from private.portfolio_research_edition_selections s
   where s.user_id=member_id and s.day=today and s.kind=l.kind
  ) d;

  return jsonb_build_object('day',today,'status','ready','assigned',assigned,'completed',completed,
   'worklist',worklist,'reports',counts);
 end;
$$;

create or replace function private.record_portfolio_automation_review(
 p_email text, p_day date, p_market text, p_symbol text,
 p_stance text, p_findings text, p_risk text, p_sources jsonb
)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  member_id uuid := private.portfolio_chatgpt_research_member(p_email);
  saved_at_value timestamptz;
  saved_id uuid;
  evidence jsonb;
 begin
  if member_id is null then raise insufficient_privilege; end if;
  if p_day is distinct from (clock_timestamp() at time zone 'Asia/Taipei')::date
   or coalesce(p_market,'') not in ('US','TW')
   or coalesce(p_symbol,'') !~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
   or coalesce(p_stance,'') not in ('supportive','adverse','mixed')
   or length(btrim(coalesce(p_findings,''))) not between 1 and 1200
   or length(btrim(coalesce(p_risk,''))) not between 1 and 1000
   or jsonb_typeof(p_sources) is distinct from 'array'
   or octet_length(p_sources::text)>16384 then raise invalid_parameter_value; end if;

  if jsonb_array_length(p_sources) not between 1 and 8 or exists (
   select 1 from jsonb_array_elements(p_sources) s(value)
   where jsonb_typeof(s.value) is distinct from 'object'
    or jsonb_typeof(s.value->'title') is distinct from 'string'
    or jsonb_typeof(s.value->'url') is distinct from 'string'
    or length(btrim(coalesce(s.value->>'title',''))) not between 1 and 180
    or length(coalesce(s.value->>'url','')) not between 12 and 1800
    or coalesce(s.value->>'url','') !~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^[:space:]]*)?$'
    or position(chr(92) in s.value->>'url')>0 or s.value->>'url' ~* '(%0[0-9a-f]|%1[0-9a-f]|%7f)'
    or case when coalesce(s.value->>'date','') ~ '^\d{4}-\d{2}-\d{2}$'
       then (s.value->>'date')::date not between date '2000-01-01' and p_day else true end
  ) or (
   select count(distinct s.value->>'url') from jsonb_array_elements(p_sources) s(value)
  )<>jsonb_array_length(p_sources) then raise invalid_parameter_value; end if;

  select jsonb_agg(jsonb_build_object('title',btrim(s.value->>'title'),'url',s.value->>'url','date',s.value->>'date') order by s.n)
  into evidence from jsonb_array_elements(p_sources) with ordinality s(value,n);

  perform pg_advisory_xact_lock(hashtextextended(member_id::text,0));
  if p_day is distinct from (clock_timestamp() at time zone 'Asia/Taipei')::date or not exists (
   select 1 from private.portfolio_research_edition_reviews s
   where s.user_id=member_id and s.day=p_day and (s.market,s.symbol)=(p_market,p_symbol)
  ) then raise invalid_parameter_value; end if;

  select r.saved_at into saved_at_value from private.completed_portfolio_edition_review(member_id,p_market,p_symbol,p_day) r;
  if found then
   return jsonb_build_object('day',p_day,'status','already-reviewed','savedAt',saved_at_value);
  end if;

  if not exists (
   select 1 from jsonb_array_elements(evidence) source
   where private.portfolio_edition_primary_source(p_market,p_symbol,p_day,source)
  ) then return private.portfolio_automation_review_attempt(p_email,p_day,p_market,p_symbol,'awaiting-evidence'); end if;

  insert into private.portfolio_member_reviews(user_id,market,symbol,locale,review) values (
   member_id,p_market,p_symbol,'zh-hant',
   jsonb_build_object('status','web-reviewed','mode','scheduled','model','ChatGPT','evidencePolicy','primary-source-v1',
    'listing',p_symbol,'asOf',p_day,'stance',p_stance,'findings',btrim(p_findings),'risk',btrim(p_risk),
    'sources',evidence,'events','[]'::jsonb)
  ) returning review_id into saved_id;

  insert into private.portfolio_edition_review_attempts as a (user_id,day,market,symbol,outcome,verified_review_id)
  values (member_id,p_day,p_market,p_symbol,'complete',saved_id)
  on conflict (user_id,day,market,symbol) do update set
   outcome=excluded.outcome,attempted_at=excluded.attempted_at,verified_review_id=excluded.verified_review_id;

  select r.saved_at into saved_at_value from private.completed_portfolio_edition_review(member_id,p_market,p_symbol,p_day) r
  where r.review_id=saved_id;
  if not found then raise data_exception using message='Review could not be read back in this edition'; end if;
  return jsonb_build_object('day',p_day,'status','saved','savedAt',saved_at_value);
 end;
$$;

commit;
