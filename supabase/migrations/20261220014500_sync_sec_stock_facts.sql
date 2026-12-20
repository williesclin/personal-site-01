-- Research project only. Run under the scheduler owner, never via PostgREST.
-- History outside each rolling release is retained. A bad release changes no facts.
create or replace function quantpath_ops.sync_sec_stock_facts()
returns jsonb language plpgsql security invoker set search_path = '' as $fn$
declare
 base constant text := 'https://raw.githubusercontent.com/williesclin/personal-site-01/main/data/';
 res record; m jsonb; a jsonb; q jsonb; stamp timestamptz; cutoff date;
 started timestamptz := clock_timestamp(); n int; changed int; seen int; stale int;
 result jsonb; tag text := 'manifest'; checksum text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('quantpath.sec.stock.sync',0)) then
   return jsonb_build_object('status','busy');
 end if;
 select status,content into res from extensions.http_get(base||'research-sync.json');
 if res.status is distinct from 200 or octet_length(res.content)>8192 then raise exception 'manifest unavailable'; end if;
 m := res.content::jsonb;
 if m->>'version' is distinct from '1' or coalesce(m->>'equitiesSha256','') !~ '^[a-f0-9]{64}$'
    or coalesce(m->>'quarterlySha256','') !~ '^[a-f0-9]{64}$' then raise exception 'bad manifest'; end if;
 checksum := m->>'quarterlySha256';
 tag := 'annual checksum';
 select status,content into res from extensions.http_get(base||'equities.json');
 if res.status is distinct from 200 or octet_length(res.content)>4000000 or
    encode(extensions.digest(convert_to(res.content,'UTF8'),'sha256'),'hex') is distinct from m->>'equitiesSha256'
 then raise exception 'annual mismatch'; end if;
 a := res.content::jsonb;
 tag := 'quarter checksum';
 select status,content into res from extensions.http_get(base||'quarterly.json');
 if res.status is distinct from 200 or octet_length(res.content)>12000000 or
    encode(extensions.digest(convert_to(res.content,'UTF8'),'sha256'),'hex') is distinct from checksum
 then raise exception 'quarter mismatch'; end if;
 q := res.content::jsonb;
 tag := 'snapshot cutoff';
 stamp := (q->>'retrievedAt')::timestamptz; cutoff := (q->>'asOf')::date;
 if stamp is null or cutoff is null or (stamp at time zone 'UTC')::date<>cutoff
    or q->>'version' is distinct from '1' or a->>'schemaVersion' is distinct from '1'
    or a->>'retrievedAt' is distinct from q->>'retrievedAt' or a->>'asOf' is distinct from q->>'asOf'
    or stamp > started + interval '10 minutes' or stamp < started - interval '48 hours'
    or exists(select 1 from public.fundamental_facts where source_key='sec_companyfacts' and retrieved_at>stamp)
 then raise exception 'stale or inconsistent snapshot'; end if;
 tag := 'issuer match';
 if jsonb_array_length(q->'companies') is distinct from 50 or jsonb_array_length(a->'companies') is distinct from 50
   or (select count(distinct i.symbol) from jsonb_array_elements(q->'companies') c
      join public.ref_instruments i on i.symbol=c->>'symbol' and i.metadata->>'cik'=c->>'cik'
      join jsonb_array_elements(a->'companies') y on y->>'symbol'=i.symbol and y->>'cik'=c->>'cik'
      where jsonb_array_length(c->'quarters')>=8 and jsonb_array_length(y->'years')>=3
      and c#>>'{ttm,end}'=c#>>'{quarters,0,end}')<>50
 then raise exception 'wrong universe'; end if;
 tag := 'unpack';
 create temporary table sec_release_stage(like public.fundamental_facts including defaults including indexes) on commit drop;
 insert into pg_temp.sec_release_stage(symbol,period_type,period_start,period_end,metric,value,unit,filed_on,accession,source_tag,
   source_form,source_key,is_derived,derivation,retrieved_at)
 with periods as (
  select c->>'symbol' sym,'annual' kind,p from jsonb_array_elements(a->'companies') c, lateral jsonb_array_elements(c->'years') p
  union all select c->>'symbol','quarter',p from jsonb_array_elements(q->'companies') c, lateral jsonb_array_elements(c->'quarters') p
  union all select c->>'symbol','ttm',c->'ttm' from jsonb_array_elements(q->'companies') c
 )
 select sym,kind,(p->>'start')::date,(p->>'end')::date,f.key,
        case when jsonb_typeof(f.value->'value')='number' then (f.value->>'value')::numeric end,'USD',
        (f.value->>'filed')::date,f.value->>'accession',f.value->>'tag',f.value->>'form','sec_companyfacts',
        coalesce(f.value->>'method','reported')<>'reported',f.value->>'method',stamp
 from periods cross join lateral jsonb_each(p) f
 where f.key in ('revenue','netIncome','operatingCashFlow','grossProfit','operatingIncome','researchDevelopment','capitalExpenditure',
  'productiveAssetPurchases','otherPpePurchases','realEstateDevelopment','costOfRevenue','sellingGeneralAdministrative','operatingSubtotal')
 and f.value<>'null'::jsonb;
 get diagnostics n = row_count;
 tag := 'validate dates and coverage';
 if (select count(*) from pg_temp.sec_release_stage where metric='revenue' and period_type='ttm')<>50
 or exists(select 1 from pg_temp.sec_release_stage where period_end>cutoff or
    (period_type='quarter' and period_end-period_start+1 not between 75 and 105) or
    (period_type<>'quarter' and period_end-period_start+1 not between 350 and 380) or
    (period_type<>'ttm' and (filed_on is null or filed_on<period_end or filed_on>cutoff or
    coalesce(accession,'') !~ '^[0-9]{10}-[0-9]{2}-[0-9]{6}$' or coalesce(source_form,'') not in ('10-Q','10-K','10-Q/A','10-K/A'))))
 or exists(select 1 from pg_temp.sec_release_stage s join public.fundamental_facts f on
  s.symbol=f.symbol and s.period_type=f.period_type and s.metric=f.metric and f.period_end>s.period_end
  where s.period_type='ttm' and s.metric='revenue')
 then raise exception 'invalid financial period'; end if;
 select count(*) into stale from pg_temp.sec_release_stage where period_type='ttm' and metric='revenue' and cutoff-period_end>155;
 tag := 'write';
 insert into public.fundamental_facts as f select * from pg_temp.sec_release_stage
 on conflict(symbol,period_type,period_end,metric) do update set period_start=excluded.period_start,value=excluded.value,
  unit=excluded.unit,filed_on=excluded.filed_on,accession=excluded.accession,source_tag=excluded.source_tag,source_form=excluded.source_form,
  is_derived=excluded.is_derived,derivation=excluded.derivation,retrieved_at=excluded.retrieved_at
 where f.source_key=excluded.source_key and f.retrieved_at<=excluded.retrieved_at and row(f.*) is distinct from row(excluded.*);
 get diagnostics changed = row_count;
 tag := 'readback';
 select count(*) into seen from pg_temp.sec_release_stage s join public.fundamental_facts f
  using(symbol,period_type,period_end,metric) where row(s.*) is not distinct from row(f.*);
 if seen<>n then raise exception 'readback mismatch'; end if;
 result:=jsonb_build_object('status','verified','issuers',50,'retrievedAt',stamp,'rows',n,'changed',changed,'verified',seen,'over155days',stale);
 tag := 'audit';
 update public.ops_dataset_status d set status=case when stale>0 and x.kind<>'annual' then 'partial' else 'ready' end,
  record_count=x.n,coverage_start=x.first,coverage_end=x.last,last_retrieved_at=stamp,updated_at=clock_timestamp(),
  notes=d.notes||jsonb_build_object('snapshotRows',x.n,'quarterlySha256',checksum,'over155days',stale)
 from (select period_type kind,count(*) n,min(period_start) first,max(period_end) last from pg_temp.sec_release_stage group by 1) x
 where d.dataset_key='fundamental_'||x.kind;
 get diagnostics n = row_count;
 if n<>3 then raise exception 'missing dataset'; end if;
 insert into public.ops_ingestion_runs(dataset_key,source_key,started_at,completed_at,status,record_count,checksum,details)
 values ('sec_stock_release','sec_companyfacts',started,clock_timestamp(),case when stale=0 then 'success' else 'partial' end,seen,checksum,result);
 drop table pg_temp.sec_release_stage;
 return result;
exception when others then
 result:=jsonb_build_object('status','failed','stage',tag,'code',sqlstate);
 insert into public.ops_ingestion_runs(dataset_key,source_key,started_at,completed_at,status,record_count,details)
 values ('sec_stock_release','sec_companyfacts',started,clock_timestamp(),'failed',0,result);
 update public.ops_dataset_status set status='stale',updated_at=clock_timestamp()
 where dataset_key in ('fundamental_annual','fundamental_quarter','fundamental_ttm') and last_retrieved_at<started-interval '48 hours';
 return result;
end $fn$;
revoke all on function quantpath_ops.sync_sec_stock_facts() from public, anon, authenticated;
select cron.schedule('quantpath-sec-stock-facts','17 2,5,10,16,23 * * *','select quantpath_ops.sync_sec_stock_facts()');
