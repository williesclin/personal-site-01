import {AI_COMPANIES} from '../app/ai-universe.mjs';

export const OFFICIAL_COMPANY_NEWS_CRON = '7,37 * * * *';
const taipeiFeed = 'https://openapi.twse.com.tw/v1/opendata/t187ap04_L';
const mops = 'https://mops.twse.com.tw/';
const taiwanIssuers = new Map([
 ['2330', ['2330','TSM']], ['2317', ['2317']], ['2454', ['2454']],
 ['3711', ['3711']], ['2382', ['2382']],
]);
const usIssuers = AI_COMPANIES.filter(({symbol}) => ['NVDA','MSFT','AMD','AVGO','AMZN'].includes(symbol))
 .map(({symbol,cik,name}) => ({symbols:[symbol],cik,name})).concat([
  {symbols:['ASML'],cik:'0000937966',name:'ASML'},
  {symbols:['2330','TSM'],cik:'0001046179',name:'TSMC'},
 ]);
const usFunds = [
 {symbol:'IVV',cik:'0001100663',series:'S000004310'},
 {symbol:'VTI',cik:'0000036405',series:'S000002848'},
 {symbol:'QQQ',cik:'0001067839',series:'S000101292'},
 {symbol:'CIBR',cik:'0001364608',series:'S000050385'},
];
export const OFFICIAL_COMPANY_NEWS_SYMBOLS = [...new Set([
 ...usIssuers.flatMap(({symbols}) => symbols), ...taiwanIssuers.keys(), ...usFunds.map(({symbol})=>symbol),
])].sort();
const listedForms = /^(8-K|10-K|10-Q|6-K|20-F)(\/A)?$/;
const fundForms = /^(497K?|N-CEN|N-CSR[S]?|NPORT-P|N-1A|485BPOS)(\/A)?$/;
const datePattern = /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;
const timestampPattern = /^20\d\d-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/;
const userAgent = 'QuantPath Labs official filings contact@quantpathlabs.com';

function dateOnly(value) {
 return datePattern.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}

function stamp(value) {
 return timestampPattern.test(value) && dateOnly(value.slice(0,10)) && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : null;
}

function rocDate(value) {
 const match = /^(\d{3})(\d{2})(\d{2})$/.exec(value);
 if (!match) return null;
 const date = `${1911 + Number(match[1])}-${match[2]}-${match[3]}`;
 return dateOnly(date) ? date : null;
}

export function parseSecCompanyNews(payload, issuer, now) {
 if (String(payload?.cik).padStart(10,'0') !== issuer.cik) throw Error('sec-cik-mismatch');
 const recent = payload.filings?.recent;
 const required = ['accessionNumber','form','filingDate','acceptanceDateTime','reportDate'];
 if (!required.every(key => Array.isArray(recent?.[key]) && recent[key].length === recent.accessionNumber.length)) throw Error('sec-payload');
 const start = new Date(now.getTime()-32 * 86400000).toISOString().slice(0,10);
 const end = now.toISOString().slice(0,10);
 const rows = new Map();
 for (const [index, accession] of recent.accessionNumber.entries()) {
  const form = recent.form[index], publishedOn = recent.filingDate[index];
  if (!listedForms.test(form)) continue;
  if (!dateOnly(publishedOn)) throw Error('sec-filing-date');
  if (publishedOn < start || publishedOn > end) continue;
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accession)) throw Error('sec-accession');
  const publishedAt = stamp(recent.acceptanceDateTime[index]);
  if (!publishedAt || Date.parse(publishedAt) > now.getTime()+300000) throw Error('sec-accepted-time');
  const eventOn = dateOnly(recent.reportDate[index]) ? recent.reportDate[index] : null;
  const id = `sec-${accession}`;
  const monthlyRevenue = issuer.cik==='0001046179' && form==='6-K' && /^tsm-revenue20\d{6}\.htm$/i.test(recent.primaryDocument?.[index]);
  rows.set(id,{
   id, symbols:issuer.symbols, kind:monthlyRevenue?'monthly-revenue':'filing',
   titles:monthlyRevenue ? {en:'TSMC reported monthly revenue (SEC Form 6-K)',zh:'台積電發布月營收（SEC 6-K）'}
    : {en:`${issuer.name} filed SEC Form ${form}`,zh:`${issuer.name} 提交 SEC ${form} 申報`},
   publishedOn, publishedAt, eventOn,
   url:`https://www.sec.gov/Archives/edgar/data/${Number(issuer.cik)}/${accession.replaceAll('-','')}/${accession}-index.html`,
   source:'SEC EDGAR',
  });
 }
 return [...rows.values()];
}

export async function parseTwseCompanyNews(payload, now) {
 if (!Array.isArray(payload) || payload.length > 2000) throw Error('twse-payload');
 const entries = new Map();
 for (const record of payload) {
  if (typeof record?.['公司代號'] !== 'string' || typeof record['發言日期'] !== 'string') throw Error('twse-schema');
  const symbol = record['公司代號'].trim(), symbols = taiwanIssuers.get(symbol);
  if (!symbols) continue;
  const publishedOn = rocDate(record['發言日期']);
  const clock = /^\d{5,6}$/.test(record['發言時間']) ? record['發言時間'].padStart(6,'0').replace(/^(\d\d)(\d\d)(\d\d)$/,'$1:$2:$3') : null;
  const publishedAt = publishedOn && clock ? stamp(`${publishedOn}T${clock}+08:00`) : null;
  const eventOn = rocDate(record['事實發生日']);
  const title = String(record['主旨 '] ?? record['主旨'] ?? '').replace(/\s+/gu,' ').trim();
  if (!publishedAt || Date.parse(publishedAt)>now.getTime()+300000 || !title || title.length>320) throw Error('twse-announcement');
  const identity = `${symbol}|${publishedAt}|${title}`;
  entries.set(identity,{
   symbols, kind:'announcement', titles:{en:`${symbol} material announcement`,zh:title},
   publishedAt, publishedOn, eventOn, url:mops, source:'TWSE / MOPS',
  });
 }
 return Promise.all([...entries].map(async ([identity,row])=>{
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity)));
  return {id:`twse-${[...digest].map(byte=>byte.toString(16).padStart(2,'0')).join('')}`,...row};
 }));
}

export function parseSecFundNews(feed, fund, now) {
 const field = (xml, tag) => new RegExp(`<${tag}>([^<]+)</${tag}>`).exec(xml)?.[1];
 const company = /<company-info>([\s\S]*?)<\/company-info>/.exec(feed)?.[1] ?? '';
 if (!feed.includes('xmlns="http://www.w3.org/2005/Atom"') || !feed.includes('</feed>') || field(company,'cik')!==fund.cik) throw Error('fund-feed-identity');
 const start = new Date(now.getTime()-32 * 86400000).toISOString().slice(0,10);
 const end = now.toISOString().slice(0,10);
 const results = new Map();
 for (const [,entry] of feed.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
  const form = field(entry,'filing-type');
  if (!fundForms.test(form)) continue;
  const publishedOn = field(entry,'filing-date');
  if (!dateOnly(publishedOn)) throw Error('fund-filing-date');
  if (publishedOn < start || publishedOn > end) continue;
  const accession = field(entry,'accession-number'), publishedAt = stamp(field(entry,'updated'));
  const url = field(entry,'filing-href');
  if (!/^\d{10}-\d{2}-\d{6}$/.test(accession) || !publishedAt || Date.parse(publishedAt)>now.getTime()+300000 ||
   url!==`https://www.sec.gov/Archives/edgar/data/${Number(fund.cik)}/${accession.replaceAll('-','')}/${accession}-index.htm`) throw Error('fund-filing');
  const id = `fund-${fund.symbol}-${accession}`;
  results.set(id,{id,symbols:[fund.symbol],kind:'fund-filing',titles:{en:`${fund.symbol} filed SEC Form ${form}`,zh:`${fund.symbol} 提交 SEC ${form} 基金申報`},
   publishedOn,publishedAt,eventOn:null,url,source:'SEC EDGAR'});
 }
 return [...results.values()];
}

async function downloadText(fetcher, url, accept) {
 const response = await fetcher(url,{
  headers:{Accept:accept,'User-Agent':userAgent},
  signal:AbortSignal.timeout(12_000),redirect:'error',
 });
 const maxBytes = 4_000_000;
 if (!response.ok || !response.body || Number(response.headers.get('content-length'))>maxBytes) throw Error('source-http');
 const reader = response.body.getReader(), decoder = new TextDecoder();
 let bytes = 0, raw = '';
 try {
  for (;;) {
   const {done,value} = await reader.read();
   if (done) break;
   bytes += value.byteLength;
   if (bytes>maxBytes) {await reader.cancel();throw Error('source-size');}
   raw += decoder.decode(value,{stream:true});
  }
 } finally {reader.releaseLock();}
 return raw+decoder.decode();
}

const downloadJson = async (fetcher,url) => JSON.parse(await downloadText(fetcher,url,'application/json'));

function databaseUrl(env, procedure) {
 return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.SUPABASE_URL??'') ? `${env.SUPABASE_URL}/rest/v1/rpc/${procedure}` : null;
}

async function databaseCall(fetcher, url, key, payload) {
 const headers = {apikey:key,'Content-Type':'application/json'};
 if (!key.startsWith('sb_secret_') && !key.startsWith('sb_publishable_')) headers.Authorization = `Bearer ${key}`;
 const response = await fetcher(url,{method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(20_000)});
 if (!response.ok) throw Error('database-http');
 return response.json();
}

export async function collectOfficialCompanyNews(env, fetcher=fetch, scheduledAt=new Date(), now=new Date()) {
 const url = databaseUrl(env,'collect_official_company_news');
 const key = env.PORTFOLIO_COLLECTION_DB_KEY;
 if (!url || !key) return {status:'awaiting-configuration'};
 async function collect(source, load) {
  try {return {source,status:'ok',events:await load()};}
  catch {return {source,status:'unavailable',events:[]};}
 }
 const reports = [];
 // Space out SEC requests across both hosts within its fair-access policy.
 const pause = () => new Promise(resolve=>setTimeout(resolve,125));
 const taiwan = collect('twse',async()=>parseTwseCompanyNews(await downloadJson(fetcher,taipeiFeed),now));
 for (const issuer of usIssuers) {
  const url = `https://data.sec.gov/submissions/CIK${issuer.cik}.json`;
  reports.push(await collect(`sec-${issuer.cik}`,async()=>parseSecCompanyNews(await downloadJson(fetcher,url),issuer,now)));
  await pause();
 }
 for (const fund of usFunds) {
  const url = `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${fund.series}&owner=exclude&count=20&output=atom`;
  reports.push(await collect(`sec-fund-${fund.cik}`,async()=>parseSecFundNews(await downloadText(fetcher,url,'application/atom+xml'),fund,now)));
  await pause();
 }
 reports.push(await taiwan);
 const receipt = await databaseCall(fetcher,url,key,{p_scheduled_at:scheduledAt.toISOString(),p_reports:reports});
 if (!receipt || !['ready','partial','unavailable'].includes(receipt.status) || !Number.isInteger(receipt.sourcesWritten)) throw Error('database-receipt');
 return receipt;
}

export function companyNewsQuery(params) {
 const symbol = (params.get('symbol') ?? '').trim().toUpperCase() || null;
 const input = params.get('limit') ?? '10';
 if ((symbol && !/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(symbol)) || !/^\d{1,2}$/.test(input) || Number(input)<1 || Number(input)>30) return null;
 return {symbol,limit:Number(input)};
}

const emptyNews = {events:[],status:'unavailable',checkedAt:null};

export async function readOfficialCompanyNews(env, query, fetcher=fetch) {
 const {symbol,limit} = query;
 if (symbol && !OFFICIAL_COMPANY_NEWS_SYMBOLS.includes(symbol)) return {...emptyNews,reason:'not-covered'};
 const url = databaseUrl(env,'read_official_company_news');
 if (!url || !env.SUPABASE_ANON_KEY) return emptyNews;
 try {
  const result = await databaseCall(fetcher,url,env.SUPABASE_ANON_KEY,{p_symbol:symbol,p_limit:limit});
  return Array.isArray(result?.events) && ['ready','partial','unavailable'].includes(result.status)? result : emptyNews;
 } catch {return emptyNews;}
}
