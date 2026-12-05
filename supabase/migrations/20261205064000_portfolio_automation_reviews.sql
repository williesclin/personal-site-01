begin;

-- The connected owner scheduler uses the same account contract as its
-- existing private pre-market valuation task.
create function private.portfolio_automation_review_scope(p_email text, p_prepare boolean default false)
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
    'savedAt',r.saved_at)) order by s.slot),'[]'::jsonb)
  into assigned,completed,worklist
  from private.portfolio_research_edition_reviews s
  left join lateral private.completed_portfolio_edition_review(member_id,s.market,s.symbol,today) r on true
  where s.user_id=member_id and s.day=today;

  select jsonb_object_agg(l.kind,jsonb_build_object('required',l.maximum,'available',c.available,
   'selected',d.selected,'missing',greatest(0,l.maximum-d.selected)))
  into counts
  from (values ('stock',5),('fund',3),('market',2)) l(kind,maximum)
  cross join lateral (
   select count(*) as available from private.portfolio_research_edition_reports r
   where r.edition_day=today and r.kind=l.kind
    and r.published_at>=today::timestamp at time zone 'Asia/Taipei'
    and r.published_at<(today+1)::timestamp at time zone 'Asia/Taipei'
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

create function private.record_portfolio_automation_review(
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

  insert into private.portfolio_member_reviews(user_id,market,symbol,locale,review) values (
   member_id,p_market,p_symbol,'zh-hant',
   jsonb_build_object('status','web-reviewed','mode','scheduled','model','ChatGPT',
    'listing',p_symbol,'asOf',p_day,'stance',p_stance,'findings',btrim(p_findings),'risk',btrim(p_risk),
    'sources',evidence,'events','[]'::jsonb)
  ) returning review_id into saved_id;

  select r.saved_at into saved_at_value from private.completed_portfolio_edition_review(member_id,p_market,p_symbol,p_day) r
  where r.review_id=saved_id;
  if not found then raise data_exception using message='Review could not be read back in this edition'; end if;
  return jsonb_build_object('day',p_day,'status','saved','savedAt',saved_at_value);
 end;
$$;

revoke all on function private.portfolio_automation_review_scope(text,boolean),
 private.record_portfolio_automation_review(text,date,text,text,text,text,text,jsonb)
 from public,anon,authenticated,service_role;

commit;
