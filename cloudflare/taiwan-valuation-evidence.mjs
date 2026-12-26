import {parseTwseHolidays} from './exchange-market-calendar.mjs';
import {isoDate, shiftDay} from './portfolio-official-events.mjs';

export const taiwanFundSymbols = new Set(['0050','006208']);
export const twseCloseUrl = 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL';
export const sitcaNavUrl = 'https://www.sitca.org.tw/MemberK0000/F/03/nav.csv';
const marketZone = 'Asia/Taipei';
const marketDay = new Intl.DateTimeFormat('sv-SE',{timeZone:marketZone,year:'numeric',month:'2-digit',day:'2-digit'});
const marketHour = new Intl.DateTimeFormat('en-GB',{timeZone:marketZone,hour:'2-digit',hourCycle:'h23'});
const weekday = day => ![0,6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
const holidayUrl = year => `https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&date=${year}0101`;
const sourcePrice = raw => {
 const text = typeof raw==='string'?raw.trim():'';
 if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(text)) return null;
 const value = Number(text.replaceAll(',',''));
 return Number.isFinite(value)&&value>=.000001&&value<=999999999?value:null;
};
const rocDay = raw => {
 const parts = typeof raw==='string'?raw.match(/^(\d{3})(\d{2})(\d{2})$/):null;
 return parts ? `${Number(parts[1])+1911}-${parts[2]}-${parts[3]}` : null;
};

async function read(fetcher,url,accept,timeout=8500) {
 const response = await fetcher(url,{headers:{Accept:accept},signal:AbortSignal.timeout(timeout),redirect:'manual'});
 if (!response.ok) throw Error('taiwan-valuation-source-unavailable');
 return response.text();
}

export async function latestTaiwanSession(fetcher,now) {
 const day=marketDay.format(now);
 // Start after the regular close. A market-wide report must still match this session.
 const end=Number(marketHour.format(now))>=14 ? day : shiftDay(day,-1);
 const days=Array.from({length:14},(_,index)=>shiftDay(end,-index));
 const years=[...new Set(days.map(date=>date.slice(0,4)))];
 const schedules=new Map(await Promise.all(years.map(async year=>{
  const calendar=await read(fetcher,holidayUrl(year),'application/json').then(JSON.parse)
   .then(data=>parseTwseHolidays(data,year)).catch(()=>null);
  return [year,calendar?new Set(calendar.events.map(event=>event.localDate)):null];
 })));
 for (const candidate of days) {
  const closed=schedules.get(candidate.slice(0,4));
  if (!closed) return null;
  if (weekday(candidate)&&!closed.has(candidate)) return candidate;
 }
 return null;
}

function acceptUnique(rows,key,value) {
 if (!rows.has(key)) rows.set(key,value);
 else if (rows.get(key)!==value) rows.set(key,null);
}

export function readTaiwanCloses(payload,symbols,expectedSession) {
 const result=new Map();
 if (!isoDate(expectedSession)||!Array.isArray(payload)) return result;
 for (const row of payload) {
  const close=sourcePrice(row?.ClosingPrice);
  if (!symbols.has(row?.Code)||!close||rocDay(row.Date)!==expectedSession) continue;
  acceptUnique(result,row.Code,close);
 }
 return result;
}

function csvFields(line) {
 return Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g),match=>
  (match[1]??match[2]).replaceAll('""','"').trim());
}

export function readTaiwanNavs(csv,symbols,expectedSession) {
 const result=new Map();
 if (!isoDate(expectedSession)||typeof csv!=='string') return result;
 const [first,...lines]=csv.replace(/^\uFEFF/,'').split(/\r?\n/);
 const headers=csvFields(first);
 const codes=['日期','受益憑證代號','基金淨值','幣別'].map(field=>headers.indexOf(field));
 if (codes.some(index=>index<0)) return result;
 const compact=expectedSession.replaceAll('-','');
 const targetSymbols=[...symbols];
 for (const line of lines) {
  if (!line.startsWith(compact+',')&&!line.startsWith('"'+compact+'",')) continue;
  if (codes[1]===headers.length-1&&!targetSymbols.some(symbol=>line.endsWith(','+symbol)||line.endsWith(',"'+symbol+'"'))) continue;
  const row=csvFields(line);
  const [day,symbol,nav,currency]=codes.map(index=>row[index]);
  const value=sourcePrice(nav);
  if (row.length!==headers.length||day!==compact||currency!=='TWD'||!symbols.has(symbol)||!value) continue;
  acceptUnique(result,symbol,value);
 }
 return result;
}

export async function loadTaiwanValuationEvidence(fetcher,now,listings) {
 const symbols=new Set(listings.filter(listing=>listing.market==='TW').map(listing=>listing.symbol));
 if (!symbols.size) return null;
 const session=await latestTaiwanSession(fetcher,now);
 if (!session) return {session:null,closes:new Map(),navs:new Map()};
 const funds=new Set([...symbols].filter(symbol=>taiwanFundSymbols.has(symbol)));
 const [closes,navs]=await Promise.all([
  read(fetcher,twseCloseUrl,'application/json').then(JSON.parse)
   .then(payload=>readTaiwanCloses(payload,symbols,session)).catch(()=>new Map()),
  funds.size?read(fetcher,sitcaNavUrl,'text/csv, application/octet-stream',15000)
   .then(csv=>readTaiwanNavs(csv,funds,session)).catch(()=>new Map()):new Map(),
 ]);
 return {session,closes,navs};
}

export function taiwanValuationInputs(evidence,symbol) {
 const session=evidence?.session;
 const close=evidence?.closes.get(symbol);
 const nav=evidence?.navs.get(symbol);
 return {
  session:session??null,
  quote:close?{price:close,sessionDate:session}:null,
  quoteEvidence:close?[{kind:'market',date:session,title:'TWSE · official daily regular-session close',url:twseCloseUrl}]:[],
  fundNav:nav?{value:nav,date:session,url:sitcaNavUrl}:null,
 };
}
