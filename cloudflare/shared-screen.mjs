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


const csvFeeds={
 TPEx:'https://www.tpex.org.tw/web/stock/aftertrading/otc_quotes_no1430/stk_wn1430_result.php?l=zh-tw&o=data&se=EW',
 TWSE:'https://www.twse.com.tw/exchangeReport/STOCK_DAY_ALL?response=open_data'
};
const fields=line=>Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),m=>(m[1]??m[2]).replaceAll('""','"').trim());
export function officialCsv(text,venue){
 const [header,...lines]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 const names=fields(header);
 const mapping=venue==='TPEx'?
  {Date:'資料日期',SecuritiesCompanyCode:'代號',CompanyName:'名稱',Close:'收盤',High:'最高',Low:'最低',TradingShares:'成交股數'}:
  {Date:'日期',Code:'證券代號',Name:'證券名稱',ClosingPrice:'收盤價',HighestPrice:'最高價',LowestPrice:'最低價',TradeVolume:'成交股數'};
 const keys=Object.entries(mapping).map(([key,label])=>[key,names.indexOf(label)]);
 if(keys.some(([,i])=>i<0))return [];
 const rows=[];
 for(const line of lines){
  const record=fields(line);
  if(record.length!==names.length)continue;
  const data=Object.fromEntries(keys.map(([k,i])=>[k,record[i]]));
  data.Date=data.Date.replaceAll('/','');
  if(/^20\d{6}$/.test(data.Date))data.Date=String(Number(data.Date.slice(0,4))-1911)+data.Date.slice(4);
  rows.push(data);
 }
 return rows;
}

async function exchangeRead(fetcher,url,accept,signal){
 for(let redirects=0;redirects<=2;redirects++){
  const r=await fetcher(url,{headers:{Accept:accept},redirect:'manual',signal,cf:{cacheTtl:900,cacheEverything:true}});
  if(r.ok)return r;
  const to=r.headers.get('location');
  if(![301,302,303,307,308].includes(r.status)||!to)break;
  const next=new URL(to,url);
  if(next.protocol!=='https:'||next.username||next.password||next.port||
    !['www.tpex.org.tw','tpex.org.tw','openapi.tpex.org.tw'].includes(next.hostname))break;
  url=next.href;
 }
 throw Error('exchange-unavailable');
}

async function download(fetcher,venue,session) {
 const signal=AbortSignal.timeout(8500);
 for(const csv of [false,true]){
  try{
   const r=await exchangeRead(fetcher,csv?csvFeeds[venue]:feeds[venue],csv?'text/csv':'application/json',signal);
   const rows=taiwanRows(csv?officialCsv(await r.text(),venue):await r.json(),session,venue);
   if(rows.length>=100&&rows.length<=3000)return rows;
  }catch{}
 }
 throw Error('coverage');
}

// This is a separate multiple filter, never a fair value estimate or an AI prediction.
export function applyMultiples(text,session,seen){
 const [header,...lines]=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
 const cols=fields(header);
 const keys=['日期','證券代號','收盤價','本益比','股價淨值比'].map(k=>cols.indexOf(k));
 if(keys.some(k=>k<0)||!session)return;
 const bySymbol=new Map();
 for(const line of lines){
  const record=fields(line);
  if(record.length!==cols.length)continue;
  const [date,code,raw,pe,pb]=keys.map(k=>record[k]);
  if(date!==session.replaceAll('-','')||!code||code.startsWith('91'))continue;
  const q=seen.get('TW:'+code);
  if(!q||q.venue!=='TWSE'||q.session!==session||q.close!==number(raw))continue;
  bySymbol.set(code,bySymbol.has(code)?null:{pe:number(pe),pb:number(pb)});
 }
 for(const [code,v] of bySymbol)if(v?.pe&&v.pb)seen.set('TW:'+code,{...seen.get('TW:'+code),...v});
}

const ratios='https://www.twse.com.tw/rwd/zh/afterTrading/BWIBBU_d?response=open_data';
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
  const [reads,ratiosText]=await Promise.all([
   Promise.all(needed.map(venue=>download(fetcher,venue,session).catch(()=>[]))),
   exchangeRead(fetcher,ratios,'text/csv',AbortSignal.timeout(5500)).then(r=>r.text()).catch(()=>'')
  ]);
  for(const [i,prices] of reads.entries())for(const p of prices){
   const k='TW:'+p.symbol,previous=seen.get(k);
   if(!seen.has(k))seen.set(k,{...p,market:'TW',venue:needed[i],session,lookupOnly:true});
   else if(previous&&(previous.venue!==needed[i]||previous.close!==p.close))seen.set(k,null);
   else if(previous)seen.set(k,{...previous,name:p.name});
  }
  if(ratiosText)applyMultiples(ratiosText,session,seen);
 }
 return {day,archived:valid,sessions:{US:sessions?.US??null,TW:session??null},rows:[...seen.values()].filter(Boolean)};
}
