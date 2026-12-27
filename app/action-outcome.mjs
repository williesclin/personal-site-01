import {firstSession} from './action-sessions.mjs';
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const SYMBOL=/^[A-Z0-9.-]{1,12}$/;
const CURRENCY=/^[A-Z]{3}$/;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function validDate(value){
 return typeof value==='string'&&DATE.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
export function addDays(date,days){
 const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}
export function validateMarketImport(value,{maxRecords=5000,now=new Date()}={}){
 if(!value||typeof value!=='object'||!Array.isArray(value.records)||value.records.length<1||value.records.length>maxRecords)throw new Error('Market import requires 1–5000 records.');
 const importedAt=new Date(now).toISOString();
 const today=importedAt.slice(0,10);
 const rights=value.rightsStatus==='approved'?'approved':'review_required';
 const quality=value.qualityStatus==='verified'?'verified':'pending';
 const seen=new Set();
 const records=value.records.map((raw,i)=>{
  if(!raw||typeof raw!=='object')throw new Error('Invalid market record '+(i+1));
  const symbol=String(raw.symbol||'').trim().toUpperCase(),sessionDate=String(raw.sessionDate||raw.date||'').trim();
  const valueAtClose=raw.adjustedClose??raw.adjusted_close;
  if(!(typeof valueAtClose==='number'||typeof valueAtClose==='string'&&/^\d+(?:\.\d+)?$/.test(valueAtClose)))throw new Error('Invalid price.');
  const adjustedClose=Number(valueAtClose),currency=String(raw.currency??'').trim().toUpperCase();
  if([raw.market,value.market].some(x=>x!=null&&x!=='US'))throw new Error('Unsupported action market.');
  const source=String(raw.source||value.source||'').trim().slice(0,120),sourceUrl=String(raw.sourceUrl||raw.source_url||value.sourceUrl||'').trim().slice(0,1000);
  if(validDate(sessionDate)&&sessionDate>today)throw new Error('Future market session is not allowed.');
  const retrievedAt=raw.retrievedAt??raw.retrieved_at??value.retrievedAt;
  if(!SYMBOL.test(symbol)||!validDate(sessionDate)||!Number.isFinite(adjustedClose)||adjustedClose<=0||!CURRENCY.test(currency)||!source||!Number.isFinite(micros(retrievedAt))||micros(retrievedAt)>micros(importedAt))throw new Error('Invalid market record '+(i+1));
  const key=symbol+'|'+sessionDate+'|'+source;if(seen.has(key))throw new Error('Duplicate market record '+key);seen.add(key);
  const qualityOK=[raw.quality_status,raw.qualityStatus].every(x=>x===undefined||x==='verified');
  const rightsOK=[raw.rights_status,raw.rightsStatus].every(x=>x===undefined||x==='approved');
  return {symbol,session_date:sessionDate,adjusted_close:adjustedClose,currency,source,source_url:sourceUrl||null,
   retrieved_at:retrievedAt,imported_at:importedAt,quality_status:qualityOK?quality:'pending',rights_status:rightsOK?rights:'review_required'};
 });
 return {records,rightsStatus:records.every(r=>r.rights_status==='approved')?'approved':'review_required',
  qualityStatus:records.every(r=>r.quality_status==='verified')?'verified':'pending'};
}
// Accept only timezone-qualified instants. Postgres timestamptz can include
// microseconds: Date.parse alone would round a just-late row down to the cutoff.
function micros(value){
 const m=typeof value==='string'&&/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.(\d{1,6}))?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.exec(value);
 if(!m||!validDate(m[1]))return NaN;
 const n=Date.parse(value)*1000+Number((m[2]||'').padEnd(6,'0').slice(3));
 return Number.isSafeInteger(n)?n:NaN;
}
const endOfDay=day=>Date.parse(day+'T00:00:00Z')*1000+86400000000-1;
const proofVersion='utc-us-close/1';

function priceAt(rows,symbol,session,cutoff){
 if(!session||session.close*1000>cutoff)return null;
 // No revision history in storage. Never substitute a later import for a
 // missing historical print, even on a subsequent run with a later cutoff.
 const latest=Math.min(cutoff,endOfDay(session.day));
 let chosen=null;
 for(const row of rows){
  if(row?.symbol!==symbol||row.session_date!==session.day||row.rights_status!=='approved'||row.quality_status!=='verified')continue;
  const fetched=micros(row.retrieved_at),imported=micros(row.imported_at);
  if(!(session.close*1000<=fetched&&fetched<=imported&&imported<=latest))continue;
  if(row.currency!=='USD'||(row.market!=null&&row.market!=='US')||typeof row.source!=='string'||!row.source.trim())return null;
  const price=row.adjusted_close;
  if(!(typeof price==='number'||typeof price==='string'&&/^\d+(?:\.\d+)?$/.test(price))||!Number.isFinite(Number(price))||Number(price)<=0)return null;
  if(chosen&&Number(price)!==Number(chosen.adjusted_close))return null;
  const order=r=>[r.source,r.imported_at,r.retrieved_at].join('\n');
  if(!chosen||order(row)<order(chosen))chosen=row;
 }
 return chosen;
}

export function evaluateSnapshot(snapshot,marketRows,today,{asOf,closeFor}={}){
 const decisionDate=snapshot.decision_date;
 if(!validDate(decisionDate)||!validDate(today))throw new Error('Invalid evaluation date');
 const cutoff=asOf===undefined?endOfDay(today):micros(asOf);
 if(!Number.isFinite(cutoff)||cutoff>endOfDay(today)||cutoff<=endOfDay(addDays(today,-1)))throw new Error('Invalid UTC evaluation cutoff');
 const config=snapshot.evidence?.evaluation??{};
 const horizons=[...new Set((config.horizonsDays??[7,30,90,180]).filter(x=>Number.isInteger(x)&&x>0&&x<=365))].sort((a,b)=>a-b);
 const benchmark=config.benchmarkSymbol??'VTI';
 const existing=snapshot.outcome?.horizons??{};
 const outcome={...snapshot.outcome,method:'next-session-adjusted-close-v1',horizons:{...existing}};
 const rows=Array.isArray(marketRows)?marketRows:[];
 const eligible=decisionDate<today&&SYMBOL.test(snapshot.symbol)&&SYMBOL.test(benchmark)&&
   [snapshot.market,config.market,config.benchmarkMarket].every(m=>m==null||m==='US')&&
   (micros(snapshot.generated_at)>endOfDay(addDays(decisionDate,-1))&&micros(snapshot.generated_at)<=endOfDay(decisionDate));
 const start=eligible?firstSession(addDays(decisionDate,1),closeFor):null;
 const entry=priceAt(rows,snapshot.symbol,start,cutoff);
 const base=priceAt(rows,benchmark,start,cutoff);
 let evaluated=0;
 // Old completed horizons are immutable. Do not mix new legs with an
 // unproven or changed entry basis from an earlier evaluation.
 const samePrint=(leg,row)=>!!leg&&!!row&&['symbol','source','session_date','retrieved_at','imported_at'].every(k=>leg[k]===row[k]);
 const compatible=!Object.keys(existing).length||(
  outcome.entryDate===start?.day&&outcome.entryAdjustedClose===Number(entry?.adjusted_close)&&
  outcome.benchmarkEntryClose===Number(base?.adjusted_close)&&outcome.benchmarkSymbol===benchmark&&
  Object.values(existing).every(h=>h?.proofVersion===proofVersion&&samePrint(h.evidence?.[0],entry)&&samePrint(h.evidence?.[1],base)));
 if(entry&&base&&compatible){
  for(const horizon of horizons){
   const key=String(horizon),targetDate=addDays(decisionDate,horizon);
   if(Object.hasOwn(existing,key)||targetDate>today)continue;
   const finish=firstSession(targetDate,closeFor);
   if(!finish||finish.day<=start.day||finish.day>today)continue;
   const end=priceAt(rows,snapshot.symbol,finish,cutoff);
   const peer=priceAt(rows,benchmark,finish,cutoff);
   if(!end||!peer)continue;
   const raw=Number(end.adjusted_close)/Number(entry.adjusted_close)-1;
   const relative=Number(peer.adjusted_close)/Number(base.adjusted_close)-1;
   if(!Number.isFinite(raw)||!Number.isFinite(relative))continue;
   Object.assign(outcome,{entryDate:start.day,entryAdjustedClose:Number(entry.adjusted_close),currency:entry.currency,
    source:entry.source,benchmarkSymbol:benchmark,benchmarkEntryClose:Number(base.adjusted_close)});
   const evidence=[entry,base,end,peer].map(({symbol,session_date,source,retrieved_at,imported_at})=>
    ({symbol,session_date,source,retrieved_at,imported_at}));
   outcome.horizons[key]={targetDate,endDate:finish.day,endAdjustedClose:Number(end.adjusted_close),return:Number(raw.toFixed(8)),
    benchmarkSymbol:benchmark,benchmarkEntryDate:start.day,benchmarkEndDate:finish.day,benchmarkReturn:Number(relative.toFixed(8)),
    excessReturn:Number((raw-relative).toFixed(8)),proofVersion,asOf:asOf??today+'T23:59:59.999999Z',evidence};
   evaluated++;
  }
 }
 const pending=horizons.filter(h=>!outcome.horizons[h]);
 const complete=horizons.length>0&&pending.length===0;
 const next=pending.length?addDays(decisionDate,pending[0]):null;
 return {outcome,evaluated,complete,nextEvaluationDate:complete?null:next&&next>today?next:addDays(today,1)};
}
export function signalDirection(score){
 const n=Number(score);if(!Number.isFinite(n))return 0;return n>=55?1:n<=45?-1:0;
}
export function summarizeEvaluations(snapshots,modelIds,horizons){
 const out=[];
 for(const modelId of modelIds)for(const horizon of horizons){
  const samples=[],dates=new Set(),symbols=new Set();
  for(const row of snapshots||[]){
   const result=row.outcome?.horizons?.[String(horizon)];if(result?.proofVersion!==proofVersion||!Number.isFinite(result.return)||!Number.isFinite(result.excessReturn))continue;
   const signal=(row.evidence?.signals||[]).find(s=>s.id===modelId&&s.available&&Number.isFinite(Number(s.score))&&['shadow','validated'].includes(s.status));
   if(!signal)continue;const direction=signalDirection(signal.score);if(!direction)continue;
   const directional=Number(result.excessReturn)*direction;samples.push(directional);dates.add(row.decision_date);symbols.add(row.symbol);
  }
  if(!samples.length)continue;
  const hit=samples.filter(v=>v>0).length/samples.length,avg=samples.reduce((a,b)=>a+b,0)/samples.length;
  out.push({proofVersion,modelId,horizonDays:horizon,sampleCount:samples.length,hitRate:Number(hit.toFixed(6)),avgExcessReturn:Number(avg.toFixed(8)),distinctDates:dates.size,distinctSymbols:symbols.size,benchmarkReady:true});
 }
 return out;
}
export function candidateReadiness(summaries,{minimumModels=4,minimumSamples=30,minimumDates=20,minimumSymbols=10,horizonDays=90}={}){
 const eligible=(summaries||[]).filter(s=>s.horizonDays===horizonDays&&s.sampleCount>=minimumSamples&&s.distinctDates>=minimumDates&&s.distinctSymbols>=minimumSymbols&&s.benchmarkReady===true);
 return {ready:new Set(eligible.map(x=>x.modelId)).size>=minimumModels,eligible,reason:eligible.length>=minimumModels?'Benchmark-adjusted evidence gate met.':'Candidate weights stay blocked until enough benchmark-adjusted, time-spread evidence exists.'};
}
export function releaseReadiness(rows,config){
 const summaries=(rows||[]).map(row=>{
  const details=row?.details&&typeof row.details==='object'?row.details:{};
  return {
   modelId:String(row?.model_id||details.modelId||''),
   horizonDays:Number(row?.horizon_days??details.horizonDays),
   sampleCount:Number(row?.sample_count??details.sampleCount),
   hitRate:Number(row?.hit_rate??details.hitRate),
   avgExcessReturn:Number(row?.avg_excess_return??details.avgExcessReturn),
   distinctDates:Number(details.distinctDates),
   distinctSymbols:Number(details.distinctSymbols),
   benchmarkReady:details.proofVersion===proofVersion&&details.benchmarkReady===true
  };
 });
 return candidateReadiness(summaries,{minimumModels:Number(config?.thresholds?.minimumModels)||4,horizonDays:90});
}
