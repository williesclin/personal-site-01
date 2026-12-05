begin;

-- An approval publishes an immutable member-only report. Daily member selections
-- refer to these IDs; public editorial articles use their own catalogue.
create table private.portfolio_research_edition_reports (
 report_id text primary key check (report_id ~ '^[a-z0-9][a-z0-9-]{0,95}$'),
 edition_day date not null,
 kind text not null check (kind in ('stock','fund','market')),
 market text,
 symbol text,
 observed_on date not null check (observed_on <= edition_day),
 published_at timestamptz not null default clock_timestamp(),
 translations jsonb not null,
 sources jsonb not null,
 comparison_values jsonb not null default '[]'::jsonb,
 check (market is null or market in ('US','TW','JP','KR','EU','GLOBAL')),
 check (
  (kind = 'market' and symbol is null)
  or (kind in ('stock','fund') and market is not null and market <> 'GLOBAL' and symbol is not null
   and symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'
   and (market <> 'TW' or symbol !~ '\.(TW|TWO)$'))
 )
);
create index portfolio_research_edition_reports_day
 on private.portfolio_research_edition_reports (edition_day,kind,published_at,report_id);

create table private.portfolio_research_editions (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 captured_at timestamptz not null default clock_timestamp(),
 holdings jsonb not null,
 primary key (user_id,day)
);

create table private.portfolio_research_edition_reviews (
 user_id uuid not null,
 day date not null,
 market text not null,
 symbol text not null,
 slot smallint not null check (slot between 1 and 5),
 primary key (user_id,day,market,symbol),
 unique (user_id,day,slot),
 foreign key (user_id,day) references private.portfolio_research_editions on delete cascade
);
create index portfolio_research_edition_reviews_rotation
 on private.portfolio_research_edition_reviews (user_id,market,symbol,day desc);

create table private.portfolio_research_edition_selections (
 user_id uuid not null,
 day date not null,
 report_id text not null references private.portfolio_research_edition_reports,
 kind text not null check (kind in ('stock','fund','market')),
 slot smallint not null,
 check (
  (kind='stock' and slot between 1 and 5) or (kind='fund' and slot between 1 and 3)
  or (kind='market' and slot between 1 and 2)
 ),
 primary key (user_id,day,report_id),
 unique (user_id,day,kind,slot),
 foreign key (user_id,day) references private.portfolio_research_editions on delete cascade
);

alter table private.portfolio_research_edition_reports enable row level security;
alter table private.portfolio_research_editions enable row level security;
alter table private.portfolio_research_edition_reviews enable row level security;
alter table private.portfolio_research_edition_selections enable row level security;
revoke all on private.portfolio_research_edition_reports,private.portfolio_research_editions,
 private.portfolio_research_edition_reviews,private.portfolio_research_edition_selections
 from public,anon,authenticated,service_role;

-- Accept only a reviewed release supplied by the server's service role. Repeating
-- the same approved payload is idempotent; an ID cannot silently change its data.
create function public.portfolio_publish_research_edition_reports(p_reports jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  item jsonb;
  translations jsonb;
  sources jsonb;
  comparison_values jsonb;
  comparison_size integer;
  today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
  report_day date;
  observation_day date;
  prior private.portfolio_research_edition_reports%rowtype;
  inserted integer := 0;
  received integer;
 begin
  if jsonb_typeof(p_reports) is distinct from 'array' or octet_length(p_reports::text) > 1048576 then
   raise invalid_parameter_value;
  end if;
  received := jsonb_array_length(p_reports);
  if received not between 1 and 50 then
   raise invalid_parameter_value;
  end if;

  -- Consistent ordering also keeps concurrent releases containing some of the
  -- same IDs from locking those IDs in opposite order.
  for item in select value from jsonb_array_elements(p_reports) order by value->>'id' loop
   if jsonb_typeof(item) is distinct from 'object'
     or coalesce(item->>'id','') !~ '^[a-z0-9][a-z0-9-]{0,95}$'
     or coalesce(item->>'kind','') not in ('stock','fund','market')
     or coalesce(item->>'day','') !~ '^\d{4}-\d{2}-\d{2}$'
     or coalesce(item->>'asOf','') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise invalid_parameter_value;
   end if;
   report_day := (item->>'day')::date;
   observation_day := (item->>'asOf')::date;
   translations := item->'translations';
   sources := item->'sources';
   comparison_values := coalesce(item->'comparisonValues','[]'::jsonb);
   if observation_day < date '2000-01-01' or observation_day > report_day or report_day > today
     or jsonb_typeof(translations) is distinct from 'object'
     or translations = '{}'::jsonb
     or jsonb_typeof(sources) is distinct from 'array'
     or jsonb_typeof(comparison_values) is distinct from 'array'
     or octet_length(item::text) > 65536 then
    raise invalid_parameter_value;
   end if;
   if jsonb_array_length(sources) not between 1 and 20 or exists (
    select 1 from jsonb_array_elements(sources) s(value)
    where jsonb_typeof(s.value) is distinct from 'object'
     or jsonb_typeof(s.value->'title') is distinct from 'string'
     or jsonb_typeof(s.value->'url') is distinct from 'string'
     or length(btrim(coalesce(s.value->>'title',''))) not between 1 and 300
     or length(coalesce(s.value->>'url','')) not between 12 and 1800
     or coalesce(s.value->>'url','') !~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^[:space:]]*)?$'
     or (s.value ? 'date' and coalesce(s.value->>'date','') !~ '^\d{4}-\d{2}-\d{2}$')
   ) then raise invalid_parameter_value; end if;

   comparison_size := jsonb_array_length(comparison_values);
   if comparison_size not in (0,2,3,4) or exists (
    select 1 from jsonb_array_elements(comparison_values) v(value)
    where case when jsonb_typeof(v.value)='number'
     then (v.value::text)::numeric not between 0 and 1000000000000000
     else true end
   ) then raise invalid_parameter_value; end if;

   if exists (
    select 1 from jsonb_each(translations) t
    where t.key not in ('zh-hant','en','ja','ko','es')
     or jsonb_typeof(t.value) is distinct from 'object'
     or jsonb_typeof(t.value->'title') is distinct from 'string'
     or jsonb_typeof(t.value->'summary') is distinct from 'string'
     or jsonb_typeof(t.value->'nextCheck') is distinct from 'string'
     or length(btrim(coalesce(t.value->>'title',''))) not between 1 and 280
     or length(btrim(coalesce(t.value->>'summary',''))) not between 1 and 2400
     or length(btrim(coalesce(t.value->>'nextCheck',''))) not between 1 and 1600
     or case when jsonb_typeof(t.value->'sections') = 'array'
      then jsonb_array_length(t.value->'sections') not between 1 and 12 or exists (
       select 1 from jsonb_array_elements(t.value->'sections') s(value)
       where jsonb_typeof(s.value) is distinct from 'object'
        or jsonb_typeof(s.value->'title') is distinct from 'string'
        or jsonb_typeof(s.value->'body') is distinct from 'string'
        or length(btrim(coalesce(s.value->>'title',''))) not between 1 and 280
        or length(btrim(coalesce(s.value->>'body',''))) not between 1 and 12000
      ) else true end
   ) then raise invalid_parameter_value; end if;

   if comparison_size>0 and exists (
    select 1 from jsonb_each(translations) t
    cross join lateral (select t.value->'comparison' as value) c
    where jsonb_typeof(c.value) is distinct from 'object'
     or length(btrim(coalesce(c.value->>'title',''))) not between 1 and 280
     or length(btrim(coalesce(c.value->>'unit',''))) not between 1 and 80
     or length(btrim(coalesce(c.value->>'caption',''))) not between 1 and 1600
     or case when jsonb_typeof(c.value->'labels')='array'
      then jsonb_array_length(c.value->'labels')<>comparison_size or exists (
       select 1 from jsonb_array_elements(c.value->'labels') label(value)
       where jsonb_typeof(label.value) is distinct from 'string'
        or length(btrim(label.value #>> '{}')) not between 1 and 120
      ) else true end
   ) then raise invalid_parameter_value; end if;

   insert into private.portfolio_research_edition_reports
    (report_id,edition_day,kind,market,symbol,observed_on,translations,sources,comparison_values)
   select item->>'id',report_day,item->>'kind',item->>'market',item->>'symbol',observation_day,translations,sources,comparison_values
   where report_day=today
   on conflict (report_id) do nothing;
   if found then
    inserted := inserted + 1;
   else
    select * into prior from private.portfolio_research_edition_reports where report_id=item->>'id';
    if not found then raise invalid_parameter_value; end if;
    if row(prior.edition_day,prior.kind,prior.market,prior.symbol,prior.observed_on,prior.translations,prior.sources,prior.comparison_values)
      is distinct from row(report_day,item->>'kind',item->>'market',item->>'symbol',observation_day,translations,sources,comparison_values) then
     raise unique_violation;
    end if;
   end if;
  end loop;
  return jsonb_build_object('received',received,'inserted',inserted);
 end;
$$;

create function public.admin_publish_portfolio_research_edition_reports(p_reports jsonb)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 begin
  if auth.uid() is null or private.verified_member() is distinct from true or private.is_admin() is distinct from true then
   raise insufficient_privilege;
  end if;
  return public.portfolio_publish_research_edition_reports(p_reports);
 end;
$$;

create function public.portfolio_research_edition(
 p_day date default null, p_prepare boolean default false, p_locale text default 'zh-hant'
)
 returns jsonb language plpgsql security definer set search_path = '' as $$
 declare
  member_id uuid := auth.uid();
  today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
  target_day date := coalesce(p_day,today);
  day_start timestamptz := target_day::timestamp at time zone 'Asia/Taipei';
  day_end timestamptz := (target_day+1)::timestamp at time zone 'Asia/Taipei';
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
   -- Use the same lock as change_member_portfolio() to take a serialized
   -- snapshot of holdings. It also protects the selected slot sequence on retry.
   perform pg_advisory_xact_lock(hashtextextended(member_id::text,0));
   insert into private.portfolio_research_editions (user_id,day,holdings)
   select member_id,target_day,coalesce(jsonb_agg(jsonb_build_object('market',p.market,'symbol',p.symbol)
    order by p.market,p.symbol),'[]'::jsonb)
   from (select distinct market,symbol from private.portfolio_positions where user_id=member_id and quantity>0) p
   on conflict (user_id,day) do nothing;

   select * into strict edition from private.portfolio_research_editions
    where user_id=member_id and day=target_day;

   if not exists (select 1 from private.portfolio_research_edition_reviews where user_id=member_id and day=target_day) then
    -- Prefer a never-picked listing, then the least recently assigned.
    -- An equal-priority group is shuffled per member/day, persisted once.
    with progress as (
     select market,symbol,max(day) as last_day from private.portfolio_research_edition_reviews
     where user_id=member_id and day<target_day group by market,symbol
    ), eligible as (
     select h.market,h.symbol,row_number() over (order by p.last_day nulls first,
      md5(concat_ws(':',member_id::text,target_day::text,h.market,h.symbol)),h.market,h.symbol) as position
     from jsonb_to_recordset(edition.holdings) h(market text,symbol text)
     left join progress p on (p.market,p.symbol)=(h.market,h.symbol)
    )
    insert into private.portfolio_research_edition_reviews (user_id,day,market,symbol,slot)
    select member_id,target_day,market,symbol,position::smallint from eligible where position<=5;
   end if;

   -- Append verified candidates as they arrive. A previously selected report
   -- never changes its slot, and a historic date cannot get new candidates.
   with limits(kind,maximum) as (values ('stock',5),('fund',3),('market',2)),
   prior as (
    select kind,count(*) as selected from private.portfolio_research_edition_selections
    where user_id=member_id and day=target_day group by kind
   ), eligible as (
    select r.report_id,r.kind,row_number() over (partition by r.kind order by r.published_at,r.report_id) as position
    from private.portfolio_research_edition_reports r
    where r.edition_day=target_day and r.published_at>=day_start and r.published_at<day_end
     and not exists (
      select 1 from private.portfolio_research_edition_selections s
      where s.user_id=member_id and s.day=target_day and s.report_id=r.report_id
     )
     and not exists (
      select 1 from jsonb_to_recordset(edition.holdings) h(market text,symbol text)
      where (h.market,h.symbol)=(r.market,r.symbol)
     )
   )
   insert into private.portfolio_research_edition_selections (user_id,day,report_id,kind,slot)
   select member_id,target_day,e.report_id,e.kind,(coalesce(p.selected,0)+e.position)::smallint
   from eligible e join limits l on l.kind=e.kind left join prior p on p.kind=e.kind
   where e.position<=l.maximum-coalesce(p.selected,0);
  else
   select * into edition from private.portfolio_research_editions
    where user_id=member_id and day=target_day;
  end if;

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
  left join lateral (
   select review_id,saved_at,locale,review from private.portfolio_member_reviews r
   where r.user_id=s.user_id and (r.market,r.symbol)=(s.market,s.symbol)
    and r.saved_at>=day_start and r.saved_at<day_end
    and coalesce(r.review->>'stance','') not in ('','insufficient')
    and case when r.review->>'status'='reviewed' then
     coalesce(r.review->'summary'->>'en','')<>'' and coalesce(r.review->'summary'->>'zh','')<>'' and exists (
      select 1 from jsonb_array_elements_text(case when jsonb_typeof(r.review->'citations')='array'
       then r.review->'citations' else '[]'::jsonb end) citations(accession)
      where accession ~ '^\d{10}-\d{2}-\d{6}$'
     )
    when r.review->>'status'='web-reviewed' then
     r.review->>'asOf'=target_day::text and coalesce(r.review->>'findings','')<>'' and exists (
      select 1 from jsonb_array_elements(case when jsonb_typeof(r.review->'sources')='array'
       then r.review->'sources' else '[]'::jsonb end) link
      where coalesce(link->>'url','') ~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+\.[a-zA-Z]{2,}([/?#][^[:space:]]*)?$'
     )
    else false end
   order by r.saved_at desc,r.review_id desc
   limit 1
  ) r on true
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

revoke all on function public.portfolio_publish_research_edition_reports(jsonb),
 public.admin_publish_portfolio_research_edition_reports(jsonb),
 public.portfolio_research_edition(date,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.portfolio_publish_research_edition_reports(jsonb) to service_role;
grant execute on function public.admin_publish_portfolio_research_edition_reports(jsonb) to authenticated;
grant execute on function public.portfolio_research_edition(date,boolean,text) to authenticated;

commit;
