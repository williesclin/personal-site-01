begin;

-- Completion always comes from a qualifying, saved review for this Taipei day.
-- Keep the same predicate for the member response, reconciliation and receipts.
create function private.completed_portfolio_edition_review(
 p_member_id uuid,p_market text,p_symbol text,p_day date
)
 returns table(review_id uuid,saved_at timestamptz,locale text,review jsonb)
 language sql stable security invoker set search_path = '' as $$
 select r.review_id,r.saved_at,r.locale,r.review
 from private.portfolio_member_reviews r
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
   r.review->>'asOf'=p_day::text and coalesce(r.review->>'findings','')<>'' and exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(r.review->'sources')='array'
     then r.review->'sources' else '[]'::jsonb end) link
    where coalesce(link->>'url','') ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^[:space:]]*)?$'
   )
  else false end
 order by r.saved_at desc,r.review_id desc
 limit 1
$$;

-- The private entry point is shared by the authenticated member RPC and the
-- internal scheduler. Both use the same lock as change_member_portfolio().
create function private.reconcile_portfolio_research_edition(p_member_id uuid,p_day date)
 returns void language plpgsql security invoker set search_path = '' as $$
 declare
  day_start timestamptz := p_day::timestamp at time zone 'Asia/Taipei';
  day_end timestamptz := (p_day+1)::timestamp at time zone 'Asia/Taipei';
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

  -- Earlier eligible selections keep their slots. If a position is imported or
  -- acquired, remove its report from the unheld lane and use an approved replacement.
  delete from private.portfolio_research_edition_selections s
  using private.portfolio_research_edition_reports r
  where s.user_id=p_member_id and s.day=p_day and r.report_id=s.report_id
   and exists (select 1 from jsonb_to_recordset(current_holdings) h(market text,symbol text)
    where (h.market,h.symbol)=(r.market,r.symbol));

  with available_slots as (
   select k.kind,s.slot,row_number() over (partition by k.kind order by s.slot) as position
   from (values ('stock',5),('fund',3),('market',2)) k(kind,maximum)
   cross join lateral generate_series(1,k.maximum) s(slot)
   where not exists (select 1 from private.portfolio_research_edition_selections p
    where p.user_id=p_member_id and p.day=p_day and (p.kind,p.slot)=(k.kind,s.slot))
  ), eligible as (
   select r.report_id,r.kind,row_number() over (partition by r.kind order by r.published_at,r.report_id) as position
   from private.portfolio_research_edition_reports r
   where r.edition_day=p_day and r.published_at>=day_start and r.published_at<day_end
    and not exists (select 1 from private.portfolio_research_edition_selections p
     where p.user_id=p_member_id and p.day=p_day and p.report_id=r.report_id)
    and not exists (select 1 from jsonb_to_recordset(current_holdings) h(market text,symbol text)
     where (h.market,h.symbol)=(r.market,r.symbol))
  )
  insert into private.portfolio_research_edition_selections (user_id,day,report_id,kind,slot)
  select p_member_id,p_day,e.report_id,e.kind,s.slot::smallint
  from eligible e join available_slots s using (kind,position);
 end;
$$;

create or replace function public.portfolio_research_edition(
 p_day date default null, p_prepare boolean default false, p_locale text default 'zh-hant'
)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  member_id uuid := auth.uid();
  today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
  target_day date := coalesce(p_day,today);
  edition private.portfolio_research_editions%rowtype;
  review_rows jsonb;
  report_rows jsonb;
  expected_counts jsonb := jsonb_build_object('reviews',5,'stock',5,'fund',3,'market',2);
 begin
  if member_id is null or private.verified_member() is distinct from true
    or private.has_portfolio_research_access() is distinct from true then
   raise insufficient_privilege;
  end if;
  if target_day < date '2000-01-01' or target_day > today
    or coalesce(p_locale,'') not in ('zh-hant','en','ja','ko','es') or p_prepare is null then
   raise invalid_parameter_value;
  end if;

  if p_prepare and target_day = today then
   perform private.reconcile_portfolio_research_edition(member_id,target_day);
  end if;
  select * into edition from private.portfolio_research_editions where user_id=member_id and day=target_day;

  if edition.day is null then
   return jsonb_build_object('day',target_day,'status','not-created','holdingsCount',null,'capturedAt',null,
    'reviews','[]'::jsonb,'research','[]'::jsonb,'expected',expected_counts,
    'counts',jsonb_build_object('reviews',0,'completedReviews',0,'stock',0,'fund',0,'market',0));
  end if;

  -- Preserve the role of these as saved member reviews. A slot by itself never
  -- records a completion; an evidence-backed review must exist on the same day.
  select coalesce(jsonb_agg(jsonb_build_object(
    'market',s.market,'symbol',s.symbol,'status',case when r.review_id is null then 'pending' else 'complete' end,
    'completedAt',r.saved_at,'review',case when r.review_id is null then null else jsonb_build_object(
     'locale',case when r.review->>'status'='reviewed' then case when p_locale='zh-hant' then 'zh-hant' else 'en' end
      else r.locale end,
     'summary',case when r.review->>'status'='reviewed' then r.review->'summary'->>(case when p_locale='zh-hant' then 'zh' else 'en' end)
      else r.review->>'findings' end,
     'nextCheck',case when r.review->>'status'='reviewed' then r.review->'counterpoint'->>(case when p_locale='zh-hant' then 'zh' else 'en' end)
      else r.review->>'risk' end,
     'asOf',r.review->>'asOf',
     'sources',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'title',left(link->>'title',300),'url',link->>'url','date',left(link->>'date',10))))
      from jsonb_array_elements(case when jsonb_typeof(r.review->'sources')='array'
       then r.review->'sources' else '[]'::jsonb end) link
      where coalesce(link->>'url','') ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^[:space:]]*)?$'
     ),'[]'::jsonb),
     'citations',coalesce((select jsonb_agg(accession) from jsonb_array_elements_text(
      case when jsonb_typeof(r.review->'citations')='array' then r.review->'citations' else '[]'::jsonb end) citations(accession)
      where accession ~ '^\d{10}-\d{2}-\d{6}$'
     ),'[]'::jsonb)
    ) end) order by s.slot),'[]'::jsonb)
  into review_rows
  from private.portfolio_research_edition_reviews s
  left join lateral private.completed_portfolio_edition_review(s.user_id,s.market,s.symbol,s.day) r on true
  where s.user_id=member_id and s.day=target_day;

  select coalesce(jsonb_agg(jsonb_build_object(
   'id',r.report_id,'kind',s.kind,'market',r.market,'symbol',r.symbol,'asOf',r.observed_on,'publishedAt',r.published_at,
   'locale',preferred.locale,'payload',r.translations->preferred.locale ||
    jsonb_build_object('sources',r.sources,'comparisonValues',r.comparison_values)
  ) order by case s.kind when 'stock' then 1 when 'fund' then 2 else 3 end,s.slot),'[]'::jsonb)
  into report_rows
  from private.portfolio_research_edition_selections s
  join private.portfolio_research_edition_reports r using (report_id)
  cross join lateral (
   select key as locale from jsonb_object_keys(r.translations) l(key)
   order by case key when p_locale then 0 when 'zh-hant' then 1 when 'en' then 2 else 3 end,key limit 1
  ) preferred
  where s.user_id=member_id and s.day=target_day;

  return jsonb_build_object('day',target_day,'status','ready','holdingsCount',jsonb_array_length(edition.holdings),
   'capturedAt',edition.captured_at,'reviews',review_rows,'research',report_rows,'expected',expected_counts,
   'counts',jsonb_build_object('reviews',jsonb_array_length(review_rows),
    'completedReviews',jsonb_array_length(jsonb_path_query_array(review_rows,'$[*] ? (@.status == "complete")')),
    'stock',jsonb_array_length(jsonb_path_query_array(report_rows,'$[*] ? (@.kind == "stock")')),
    'fund',jsonb_array_length(jsonb_path_query_array(report_rows,'$[*] ? (@.kind == "fund")')),
    'market',jsonb_array_length(jsonb_path_query_array(report_rows,'$[*] ? (@.kind == "market")'))));
 end;
$$;

-- One receipt per Taipei day, with the actual results of the most recent
-- bounded batch. The private cursor lets later batches reach every member.
create table private.portfolio_research_edition_batch_receipts (
 day date primary key,
 run_count bigint not null default 1 check (run_count>0),
 started_at timestamptz not null,
 finished_at timestamptz not null check (finished_at>=started_at),
 last_cursor uuid,
 receipt jsonb not null check (jsonb_typeof(receipt)='object')
);
alter table private.portfolio_research_edition_batch_receipts enable row level security;
revoke all on private.portfolio_research_edition_batch_receipts from public,anon,authenticated,service_role;

create function private.run_portfolio_research_edition_batch(p_limit integer default 100)
 returns jsonb language plpgsql security invoker set search_path = '' as $$
 declare
  started_at timestamptz := clock_timestamp();
  today date := (started_at at time zone 'Asia/Taipei')::date;
  prior_cursor uuid;
  next_cursor uuid;
  member record;
  observed record;
  eligible_members integer := 0;
  attempted_members integer := 0;
  ready_members integer := 0;
  busy_members integer := 0;
  failed_members integer := 0;
  review_slots integer := 0;
  completed_reviews integer := 0;
  stocks integer := 0;
  funds integer := 0;
  markets integer := 0;
  last_failure_code text;
  batch_receipt jsonb;
 begin
  if p_limit is null or p_limit not between 1 and 200 then raise invalid_parameter_value; end if;
  if not pg_try_advisory_xact_lock(0,hashtext('quantpath.portfolio_research_edition_batch')) then
   return jsonb_build_object('day',today,'status','busy');
  end if;
  select r.last_cursor into prior_cursor from private.portfolio_research_edition_batch_receipts r where r.day=today;
  next_cursor := prior_cursor;

  for member in
   select m.user_id,count(*) over () as member_count
   from public.memberships m join auth.users u on u.id=m.user_id
   where u.email_confirmed_at is not null
    and m.plan in ('research','pro') and m.status in ('active','canceling')
    and m.period_start<=now() and m.period_end>now()
   order by (m.user_id<=prior_cursor),m.user_id
   limit p_limit
  loop
   exit when today<>(clock_timestamp() at time zone 'Asia/Taipei')::date;
   eligible_members := member.member_count;
   attempted_members := attempted_members+1;
   next_cursor := member.user_id;
   if not pg_try_advisory_xact_lock(hashtextextended(member.user_id::text,0)) then
    busy_members := busy_members+1;
    continue;
   end if;

   begin
    perform private.reconcile_portfolio_research_edition(member.user_id,today);
    -- Assert the edition is visible and count saved rows, including qualifying
    -- reviews. A selected slot contributes nothing to the completion count.
    select rv.assigned,rv.completed,rs.stock,rs.fund,rs.market into strict observed
    from private.portfolio_research_editions e
    cross join lateral (
     select count(*) as assigned,count(c.review_id) as completed
     from private.portfolio_research_edition_reviews r
     left join lateral private.completed_portfolio_edition_review(r.user_id,r.market,r.symbol,r.day) c on true
     where r.user_id=e.user_id and r.day=e.day
    ) rv
    cross join lateral (
     select count(*) filter (where s.kind='stock') as stock,count(*) filter (where s.kind='fund') as fund,
      count(*) filter (where s.kind='market') as market
     from private.portfolio_research_edition_selections s where s.user_id=e.user_id and s.day=e.day
    ) rs
    where e.user_id=member.user_id and e.day=today;
    ready_members := ready_members+1;
    review_slots := review_slots+observed.assigned;
    completed_reviews := completed_reviews+observed.completed;
    stocks := stocks+observed.stock;
    funds := funds+observed.fund;
    markets := markets+observed.market;
   exception when others then
    -- A failed member rolls back independently. Keep a SQLSTATE for diagnosis
    -- without storing an exception detail or a member identity in the receipt.
    failed_members := failed_members+1;
    last_failure_code := sqlstate;
   end;
  end loop;

  batch_receipt := jsonb_strip_nulls(jsonb_build_object('day',today,
   'status',case when busy_members+failed_members>0 then 'partial' else 'checked' end,
   'eligibleMembers',eligible_members,'attemptedMembers',attempted_members,'readyMembers',ready_members,
   'busyMembers',busy_members,'failedMembers',failed_members,'lastFailureCode',last_failure_code,
   'readBack',jsonb_build_object('reviewSlots',review_slots,'completedReviews',completed_reviews,
    'stock',stocks,'fund',funds,'market',markets)));
  insert into private.portfolio_research_edition_batch_receipts as r
   (day,started_at,finished_at,last_cursor,receipt)
  values (today,started_at,clock_timestamp(),next_cursor,batch_receipt)
  on conflict (day) do update set run_count=r.run_count+1,started_at=excluded.started_at,
   finished_at=excluded.finished_at,last_cursor=excluded.last_cursor,receipt=excluded.receipt;
  return batch_receipt;
 end;
$$;

revoke all on function private.completed_portfolio_edition_review(uuid,text,text,date),
 private.reconcile_portfolio_research_edition(uuid,date),private.run_portfolio_research_edition_batch(integer)
 from public,anon,authenticated,service_role;

do $$ begin
 if to_regprocedure('cron.schedule(text,text,text)') is not null then
  perform cron.schedule('quantpath_member_research_editions','2,17,32,47 * * * *',
   'select private.run_portfolio_research_edition_batch();');
 end if;
end $$;

commit;
