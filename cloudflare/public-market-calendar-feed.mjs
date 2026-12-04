import {download, englishDate, hour12, htmlText, inZone, isoDate, monthIndex, shiftDay, wallTime} from './portfolio-official-events.mjs';

const cabinet = {
 id:'jp-cao-gdp', market:'JP', name:'Japan Cabinet Office', timeZone:'Asia/Tokyo',
 url:'https://www.esri.cao.go.jp/en/sna/kouhyou/kouhyou_top.html',
 kinds:['macro'],
};
const japanBank = {
 id:'jp-boj', market:'JP', name:'Bank of Japan', timeZone:'Asia/Tokyo',
 url:'https://www.boj.or.jp/en/about/calendar/',
 kinds:['macro','policy'],
};
const koreaBank = {
 id:'kr-bok', market:'KR', name:'Bank of Korea', timeZone:'Asia/Seoul',
 url:'https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?menuNo=400359',
 kinds:['macro'],
};

const koreanSeries = [
 [/^Balance of Payments\b/i,'balance-of-payments','Korea balance of payments','韓國國際收支'],
 [/^Gross National Income\b/i,'gni','Korea gross national income','韓國國民總所得'],
 [/^Real Gross Domestic Product\b/i,'gdp','Korea GDP advance estimate','韓國 GDP 概估'],
 [/^Monetary and Liquidity Aggregates\b/i,'liquidity','Korea monetary and liquidity aggregates','韓國貨幣與流動性統計'],
 [/^Export\/Import Price Indexes\b/i,'trade-prices','Korea export and import price indexes','韓國進出口物價指數'],
 [/^Producer Price Indexes\b/i,'ppi','Korea producer price indexes','韓國生產者物價指數'],
 [/^Consumer Survey Index\b/i,'consumer-survey','Korea consumer survey index','韓國消費者調查指數'],
 [/^Business Survey Index\b/i,'business-survey','Korea business and economic sentiment','韓國企業景氣與經濟信心'],
 [/^Household Credit\b/i,'household-credit','Korea household credit','韓國家庭信用統計'],
];

const japaneseSeries = [
 [/^Statement on Monetary Policy$/i,'policy-statement','Bank of Japan monetary policy statement','日本央行貨幣政策聲明','policy'],
 [/^Tankan \([^)]*\): Summary$/i,'tankan','Japan Tankan business survey','日本短觀企業景氣調查','macro'],
 [/^Corporate Goods Price Index\b/i,'cgpi','Japan corporate goods price index','日本企業物價指數','macro'],
 [/^Indicators for Core CPI$/i,'core-cpi-indicators','Bank of Japan core CPI indicators','日本央行核心 CPI 指標','macro'],
];

const two = value => String(value).padStart(2,'0');

function tableWith(html, pattern) {
 return Array.from(html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi), match=>match[0])
  .find(table=>pattern.test(htmlText(table)));
}

function rows(table) {
 return Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), row=>
  Array.from(row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), cell=>cell[1]));
}

function time24(value) {
 const matched = value.match(/^(\d{1,2}):([0-5]\d)$/);
 if (!matched || Number(matched[1])>23) return null;
 return `${two(matched[1])}:${matched[2]}`;
}

function event(source, key, localDate, time, en, zh, {kind='macro', period=null, url=source.url}={}) {
 const startsAt=time ? wallTime(localDate,time,source.timeZone) : null;
 return {
  id:`${source.id}-${key}`, market:source.market, kind, localDate, startsAt, timeZone:source.timeZone,
  status:startsAt?'scheduled':'time-tbd', period, title:{en,zh},
  source:{id:source.id,name:source.name,url},
 };
}

export function parseJapanGdpSchedule(html) {
 const table=tableWith(html,/Reporting period Release Date Time .*\b(The\s+(First|Second) Preliminary)\b/i);
 if (!table) throw Error('japan-gdp-calendar-unrecognized');
 const results=[];
 for (const [periodText,dateText,timeText] of rows(table).map(row=>row.map(htmlText))) {
  if (!periodText || !dateText) continue;
  const periodMatch=periodText.match(/^([A-Za-z]{3})\.?\s*-\s*[A-Za-z]{3}\.?\s+(20\d{2})\s*\(The\s+(First|Second) Preliminary\)$/i);
  const day=englishDate(dateText.replace(/^[A-Za-z]+,\s*/,''));
  if (!periodMatch || !day) continue;
  const [,month,year,revision]=periodMatch;
  const quarter=Math.ceil(monthIndex(month)/3);
  if (!quarter) continue;
  const key=revision.toLowerCase();
  const stage=key==='second'?'第二次':'第一次';
  results.push(event(cabinet,`${year}-q${quarter}-${key}`,day,hour12((timeText??'').replace(/\s*\(JST\)$/i,'')),
   `Japan Q${quarter} GDP (${key} preliminary)`,`日本第 ${quarter} 季 GDP ${stage}初估`,{period:`${year}-Q${quarter}`}));
 }
 if (!results.length) throw Error('japan-gdp-calendar-empty');
 return results;
}

export function parseBankOfJapanSchedule(html) {
 const table=tableWith(html,/Table\s*:\s*Release Schedule Date Time Title/i);
 const updatedText=htmlText(html).match(/last update:\s*([A-Za-z]+\s+\d{1,2},\s+20\d{2})/i)?.[1];
 const updatedOn=updatedText && englishDate(updatedText);
 if (!table || !updatedOn) throw Error('japan-bank-calendar-unrecognized');
 let year=Number(updatedOn.slice(0,4)),month=Number(updatedOn.slice(5,7)),day=null;
 const events=[],dates=[];
 for (const [dateText,timeText,title] of rows(table).map(row=>row.map(htmlText))) {
  if (!title) continue;
  if (dateText) {
   const date=dateText.match(/^(?:([A-Za-z]{3,9})\.?\s+)?(\d{1,2})$/);
   day=null;
   if (date) {
    const nextMonth=date[1] ? monthIndex(date[1]) : month;
    if (nextMonth) {
     if (nextMonth+6<month) year+=1;
     month=nextMonth;
     const possibleDay=`${year}-${two(month)}-${two(date[2])}`;
     if (isoDate(possibleDay)) {day=possibleDay;dates.push(day);}
    }
   }
  }
  const series=japaneseSeries.find(([pattern])=>pattern.test(title));
  if (!day || !series) continue;
  const [,key,en,zh,kind]=series;
  events.push(event(japanBank,`${day}-${key}`,day,time24(timeText??''),en,zh,{kind}));
 }
 if (!dates.length) throw Error('japan-bank-calendar-empty');
 return {events,updatedOn,dates};
}

export function parseBankOfKoreaSchedule(html, url=koreaBank.url) {
 const table=tableWith(html,/^Date Time Names of Statistics Note\b/i);
 if (!table) throw Error('korea-bank-calendar-unrecognized');
 const events=[],dates=[],years=new Set();
 for (const [dateCell,timeCell,statisticsCell] of rows(table)) {
  const day=htmlText(dateCell??'');
  if (!isoDate(day) || !statisticsCell) continue;
  dates.push(day);
  years.add(day.slice(0,4));
  const statistics=Array.from(statisticsCell.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi),item=>htmlText(item[1]));
  for (const title of statistics.length ? statistics : [htmlText(statisticsCell)]) {
   const series=koreanSeries.find(([pattern])=>pattern.test(title));
   if (!series) continue;
   const [,key,en,zh]=series;
   const quarter=title.match(/\bQ([1-4]) (?:of )?(20\d{2})\b/i);
   const month=title.match(/\b(?:in|for) ([A-Za-z]+) (20\d{2})\b/i);
   const monthNumber=month&&monthIndex(month[1]);
   const period=quarter?`${quarter[2]}-Q${quarter[1]}`:monthNumber?`${month[2]}-${two(monthNumber)}`:null;
   events.push(event(koreaBank,`${day}-${key}`,day,time24(htmlText(timeCell??'')),en,zh,{url,period}));
  }
 }
 if (!years.size) throw Error('korea-bank-calendar-empty');
 return {events,years,dates};
}

const deadline=8_000;

async function collectKorea(fetcher,until) {
 const current=await download(fetcher,koreaBank.url,'text/html',deadline).then(html=>parseBankOfKoreaSchedule(html));
 const nextYear=until.slice(0,4);
 if (current.years.has(nextYear)) return current;
 const nextUrl = new URL(koreaBank.url);
 nextUrl.searchParams.set('date',`${nextYear}-01`);
 try {
  const next=await download(fetcher,nextUrl.href,'text/html',deadline).then(html=>parseBankOfKoreaSchedule(html,nextUrl.href));
  if (!next.years.has(nextYear)) return {...current,status:'partial'};
  return {events:[...current.events,...next.events.filter(row=>!current.years.has(row.localDate.slice(0,4)))],
   dates:[...current.dates,...next.dates]};
 } catch {
  return {...current,status:'partial'};
 }
}

export async function collectAsiaMarketCalendar({fetcher=fetch, now=new Date()}={}) {
 const checkedAt=now.toISOString(), checkedOn=inZone(now,'Asia/Taipei').date;
 const from=shiftDay(checkedOn,-1), until=shiftDay(checkedOn,45);
 const sources=[
  [cabinet,async()=>({events:parseJapanGdpSchedule(await download(fetcher,cabinet.url,'text/html',deadline))})],
  [japanBank,async()=>{
   const {events,dates,updatedOn}=parseBankOfJapanSchedule(await download(fetcher,japanBank.url,'text/html',deadline));
   return {events,dates,updatedOn,status:updatedOn<shiftDay(checkedOn,-14)?'partial':'ok'};
  }],
  [koreaBank,()=>collectKorea(fetcher,until)],
 ];
 return Promise.all(sources.map(async ([source,collect])=>{
  try {
   const {events,status,updatedOn,dates=events.map(row=>row.localDate)}=await collect();
   const orderedDates=[...dates].sort();
   const coverageFrom=orderedDates[0]??null, coverageThrough=orderedDates.at(-1)??null;
   return {...source,calendarType:'release',status:status??'ok',checkedAt,checkedOn,updatedOn,
    coverageFrom,coverageThrough,events:[...new Map(events.filter(row=>row.localDate>=from&&row.localDate<=until)
     .map(row=>[row.id,row])).values()].sort((a,b)=>a.localDate.localeCompare(b.localDate)||a.id.localeCompare(b.id))};
  } catch {
   return {...source,calendarType:'release',status:'unavailable',coverageFrom:null,coverageThrough:null,events:[]};
  }
 }));
}
