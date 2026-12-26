import {latestTaiwanSession,twseCloseUrl} from './taiwan-valuation-evidence.mjs';

const feeds={TWSE:twseCloseUrl,TPEx:'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes'};
function number(raw) {
 if(typeof raw!=='string'||! /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw.trim()))return null;
 const n=Number(raw.replaceAll(',',''));
 return Number.isFinite(n)&&n>0?n:null;
}

export function taiwanRows(payload,session,venue){
 if(!Array.isArray(payload)||!Object.hasOwn(feeds,venue)||!/^20\d\d-\d\d-\d\d$/.test(session)
    ||!Number.isFinite(Date.parse(session))||new Date(session).toISOString().slice(0,10)!==session)return [];
 const roc=String(Number(session.slice(0,4))-1911)+session.slice(5).replace('-','');
 const rows=new Map();
 const listed=venue==='TWSE';
 for(const v of payload){
  if(v?.Date!==roc)continue;
  const symbol=listed?v.Code:v.SecuritiesCompanyCode;
  const name=listed?v.Name:v.CompanyName;
  if(typeof symbol!=='string'||!/^[1-9]\d{3}$/.test(symbol)||typeof name!=='string'||!name.trim()||name.length>64)continue;
  const close=number(listed?v.ClosingPrice:v.Close),shares=number(listed?v.TradeVolume:v.TradingShares);
  const high=number(listed?v.HighestPrice:v.High),low=number(listed?v.LowestPrice:v.Low);
  if(!close||close>=1e9||!shares||!low||!high||low>close||high<close)continue;
  if(!rows.has(symbol))rows.set(symbol,{symbol,name:name.trim(),close});
  else if(rows.get(symbol)?.close!==close||rows.get(symbol)?.name!==name.trim())rows.set(symbol,null);
 }
 return [...rows.values()].filter(Boolean);
}

async function download(fetcher,venue,session) {
 const r=await fetcher(feeds[venue],{headers:{Accept:'application/json'},redirect:'manual',
  signal:AbortSignal.timeout(12000),cf:{cacheTtl:900,cacheEverything:true}});
 if(!r.ok)throw Error('upstream');
 const rows=taiwanRows(await r.json(),session,venue);
 if(rows.length<100||rows.length>3000)throw Error('coverage');
 return rows;
}

// Fixed sources and an independently verified session only. Never serialize user positions.
export async function collectSharedCloses(env,at,fetcher=fetch) {
 if(!/^[a-f0-9]{64}$/.test(env.QPL_SHARED_VALUATION_COLLECTOR_TOKEN??'')||!env.SUPABASE_ANON_KEY||
   !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL??'')) return {status:'disabled'};
 const session=await latestTaiwanSession(fetcher,at);
 if(!session)return {status:'calendar-unavailable'};
 const receipts=[];
 for(const venue of Object.keys(feeds)){
  try {
   const rows=await download(fetcher,venue,session);
   const res=await fetcher(env.SUPABASE_URL+'/rest/v1/rpc/qpl_tw_snapshot',{method:'POST',redirect:'manual',
    signal:AbortSignal.timeout(18000),headers:{apikey:env.SUPABASE_ANON_KEY,
     'X-QPL-Collection-Token':env.QPL_SHARED_VALUATION_COLLECTOR_TOKEN,'Content-Type':'application/json'},
    body:JSON.stringify({p_session:session,p_venue:venue,p_rows:rows})});
   if(!res.ok)throw Error('storage');
   const receipt=await res.json();
   if(receipt?.venue!==venue||receipt.session!==session||receipt.matched!==rows.length||
     !Number.isInteger(receipt.added)||receipt.added<0||receipt.added>rows.length)throw Error('verification');
   receipts.push({venue,added:receipt.added,matched:receipt.matched});
  }catch{receipts.push({venue,failed:true});}
 }
 return {session,receipts,status:receipts.some(r=>r.failed)?'partial':'verified'};
}

// When today's archive is incomplete, show date-checked official TW prices for lookup.
// Live rows must never qualify a valuation or trigger a model.
export async function screenCoverage(saved,day,sessions,fetcher=fetch){
 const valid=saved?.day===day&&Array.isArray(saved.rows);
 const rows=valid?saved.rows.filter(r=>r?.session&&r.session===saved.sessions?.[r.market]&&
  (r.market==='TW'||r.session===sessions?.US)):[];
 const session=valid?saved.sessions?.TW:sessions?.TW;
 const seen=new Map(rows.map(r=>[r.market+':'+r.symbol,r]));
 if(session&&session<=day&&(!sessions?.TW||session===sessions.TW)){
  const needed=Object.keys(feeds).filter(venue=>rows.filter(r=>r.venue===venue).length<100);
  const reads=await Promise.all(needed.map(venue=>download(fetcher,venue,session).catch(()=>[])));
  for(const [i,prices] of reads.entries())for(const p of prices){
   const k='TW:'+p.symbol,previous=seen.get(k);
   if(!seen.has(k))seen.set(k,{...p,market:'TW',venue:needed[i],session,lookupOnly:true});
   else if(previous&&(previous.venue!==needed[i]||previous.close!==p.close))seen.set(k,null);
   else if(previous)seen.set(k,{...previous,name:p.name});
  }
 }
 return {day,archived:valid,sessions:{US:sessions?.US??null,TW:session??null},rows:[...seen.values()].filter(Boolean)};
}
