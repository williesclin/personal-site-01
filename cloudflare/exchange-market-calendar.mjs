import {KRX_YEAR_END_NOTICE, MARKET_ZONES, OFFICIAL_EXCHANGE_EVENTS} from '../app/four-market-calendar-data.mjs';
import {download, englishDate, hour12, htmlText, inZone, isoDate, monthIndex, shiftDay, wallTime} from './portfolio-official-events.mjs';

const nyse = {id:'us-nyse', market:'US', name:'NYSE', url:'https://www.nyse.com/trade/hours-calendars'};
const jpx = {id:'jp-jpx', market:'JP', name:'Japan Exchange Group', url:'https://www.jpx.co.jp/english/corporate/about-jpx/calendar/index.html'};
const krx = {id:'kr-krx', market:'KR', name:'Korea Exchange', url:KRX_YEAR_END_NOTICE};
const twse = {id:'tw-twse', market:'TW', name:'Taiwan Stock Exchange', url:'https://www.twse.com.tw/zh/trading/holiday.html'};
const nyseNames = new Map([
 ["New Year's Day",'元旦'], ['Martin Luther King, Jr. Day','馬丁路德金恩紀念日'],
 ["Washington's Birthday",'華盛頓誕辰紀念日'], ['Good Friday','耶穌受難日'], ['Memorial Day','陣亡將士紀念日'],
 ['Juneteenth National Independence Day','六月節'], ['Independence Day','美國獨立紀念日'],
 ['Labor Day','勞動節'], ['Thanksgiving Day','感恩節'], ['Christmas Day','聖誕節'],
]);
const jpxNames = new Map([
 ["New Year's Day",'元旦'], ['Coming of Age Day','成人之日'], ['National Foundation Day','建國紀念日'],
 ["Emperor's Birthday",'天皇誕生日'], ['Vernal Equinox','春分'], ['Showa Day','昭和之日'],
 ['Constitution Memorial Day','憲法紀念日'], ['Greenery Day','綠之日'], ["Children's Day",'兒童節'],
 ['Marine Day','海之日'], ['Mountain Day','山之日'], ['Respect for the Aged Day','敬老之日'],
 ['Autumnal Equinox','秋分'], ['Sports Day','體育之日'], ['Culture Day','文化之日'],
 ['Labor Thanksgiving Day','勤勞感謝日'],
]);
const twseNames = new Map([
 ['中華民國開國紀念日','New Year’s Day'], ['農曆除夕及春節','Lunar New Year'],
 ['和平紀念日','Peace Memorial Day'], ['兒童節及民族掃墓節','Children’s Day and Tomb Sweeping Day'],
 ['勞動節','Labor Day'], ['端午節','Dragon Boat Festival'], ['中秋節','Mid-Autumn Festival'],
 ['孔子誕辰紀念日/教師節','Teachers’ Day'], ['國慶日','National Day'],
 ['臺灣光復暨金門古寧頭大捷紀念日','Retrocession Day'], ['行憲紀念日','Constitution Day'],
]);

const two = value => String(value).padStart(2,'0');
const cleanName = value => value.replace(/[’‘]|&rsquo;/g,"'").trim();
const isWeekday = date => ![0,6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

function exchangeEvent(venue, localDate, en, zh, {time=null, url=venue.url}={}) {
 const timeZone=MARKET_ZONES[venue.market];
 return {
  id:`${venue.market.toLowerCase()}-exchange-holiday-${localDate}`,
  market:venue.market, kind:'holiday', localDate, timeZone,
  startsAt:time ? wallTime(localDate,time,timeZone) : null,
  status:'scheduled', title:{en,zh}, source:{id:venue.id,name:venue.name,url},
 };
}

function rows(table) {
 return Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi), row=>
  Array.from(row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi),
   cell=>htmlText(cell[1].replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi,''))));
}

function annual(years, events) {
 if (!years.size || !events.length) throw Error('official-exchange-calendar-empty');
 return {years,events};
}

export function parseNyseHolidays(html) {
 const table=Array.from(html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi),match=>match[0])
  .find(candidate=>/^Holiday 20\d{2}\b/.test(htmlText(candidate)));
 if (!table) throw Error('nyse-holiday-calendar-unrecognized');
 const [[, ...yearColumns], ...body]=rows(table);
 if (!yearColumns.length || !yearColumns.every(column=>/^20\d{2}$/.test(column))) {
  throw Error('nyse-holiday-years-unrecognized');
 }
 const years=new Set(yearColumns),events=[];
 for (const [name, ...dates] of body) {
  if (!name || dates.length!==yearColumns.length) throw Error('nyse-holiday-row-unrecognized');
  for (const [index, dateText] of dates.entries()) {
   if (/^[-–—]\**$/.test(dateText)) continue;
   const field=dateText.match(/^(?:[A-Za-z]+,\s*)?([A-Za-z]+\s+\d{1,2})(?:\b|$)/);
   const day=field&&englishDate(`${field[1]}, ${yearColumns[index]}`);
   if (!day) throw Error('nyse-holiday-date-unrecognized');
   const zh=nyseNames.get(cleanName(name))??'交易所公告';
   events.push(exchangeEvent(nyse,day,`NYSE · ${name} closure`,`紐約證交所${zh}休市`));
  }
 }
 for (const [,paragraph] of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
  const plain=htmlText(paragraph);
  const closing=plain.match(/\bclose early at (\d{1,2}:\d{2}\s*[ap]\.?m\.?)\s*(?:\([^)]*\)\s*)?on\s+(.+)/i);
  if (!closing) continue;
  const time=hour12(closing[1]);
  if (!time) continue;
  for (const [,date] of closing[2].matchAll(/\b([A-Za-z]+\s+\d{1,2},\s+20\d{2})\b/g)) {
   const localDate=englishDate(date);
   if (!localDate||!years.has(localDate.slice(0,4))) continue;
   const eve=localDate.endsWith('-12-24'), thanks=/day after Thanksgiving/i.test(plain);
   const en=eve?'Christmas Eve early close':thanks?'Day after Thanksgiving early close':'Early close';
   const zh=eve?'平安夜提前收市':thanks?'感恩節次日提前收市':'提前收市';
   events.push(exchangeEvent(nyse,localDate,`NYSE · ${en}`,`紐約證交所${zh}`,{time}));
  }
 }
 return annual(years,events);
}

export function parseJpxHolidays(html) {
 const sections=Array.from(html.matchAll(/<h2\b[^>]*>\s*(?:<span\b[^>]*>\s*)?(20\d{2})\s*(?:<\/span>\s*)?<\/h2>([\s\S]*?)(?=<h2\b|$)/gi));
 const years=new Set(),events=[];
 for (const [,year,section] of sections) {
  const table=section.match(/<table\b[^>]*>[\s\S]*?<\/table>/i)?.[0];
  if (!table) continue;
  const found=[];
  for (const [label,name] of rows(table)) {
   const date=label?.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})\s+\(/);
   if (!date||!name) continue;
   const localDate=`${year}-${two(monthIndex(date[1]))}-${two(date[2])}`;
   if (!isoDate(localDate)) continue;
   found.push(localDate);
   if (!isWeekday(localDate)) continue;
   const endOfYear=localDate.endsWith('-12-31');
   const translationKey=cleanName(name).replace(/\s+\(.*\) observed$/i,'');
   const en=endOfYear?'year-end closure':`${name} closure`;
   const zh=endOfYear?'年末休市':`${jpxNames.get(translationKey)??'公告日'}休市`;
   events.push(exchangeEvent(jpx,localDate,`Tokyo Stock Exchange · ${en}`,`東京證交所${zh}`));
  }
  if (found.length) years.add(year);
 }
 return annual(years,events);
}

function twseYearUrl(year) {
 return `https://www.twse.com.tw/rwd/zh/holidaySchedule/holidaySchedule?response=json&date=${year}0101`;
}

export function parseTwseHolidays(data, year) {
 const rocYear=Number(year)-1911;
 if (data?.stat?.toLowerCase()!=='ok'||![rocYear,Number(year)].includes(Number(data.queryYear))||
     !String(data.title).startsWith(`${rocYear} 年市場開休市`)||!Array.isArray(data.data)) {
  throw Error('twse-holiday-calendar-unrecognized');
 }
 const events=[];
 for (const row of data.data) {
  if (!Array.isArray(row)) continue;
  const [date,name,note='']=row;
  if (typeof date!=='string'||date.slice(0,4)!==year||!isoDate(date)||!isWeekday(date)||typeof name!=='string') continue;
  const settlementOnly=/^市場無交易/.test(name);
  if (!settlementOnly&&(typeof note!=='string'||!/放假|補假|休市/.test(note))) continue;
  const key=name.replace(/^\d{3}年/,'').replace(/\s/g,'');
  const en=settlementOnly?'Settlement only (no trading)':`${twseNames.get(key)??'Official market holiday'} closure`;
  const zh=settlementOnly?'市場無交易，僅辦理交割':`臺灣證交所${name.trim()}休市`;
  events.push(exchangeEvent(twse,date,`TWSE · ${en}`,zh,{url:twseYearUrl(year)}));
 }
 return annual(new Set([year]),events);
}

async function collectTwse(fetcher, years) {
 const results=await Promise.allSettled(years.map(async year=>{
  const text=await download(fetcher,twseYearUrl(year),'application/json',6500);
  return parseTwseHolidays(JSON.parse(text),year);
 }));
 const valid=results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
 return annual(new Set(valid.flatMap(result=>Array.from(result.years))),valid.flatMap(result=>result.events));
}

function annualHorizon({years}, requiredYears) {
 const first=requiredYears.find(year=>years.has(year));
 if (!first) return {status:'partial',coverageFrom:null,coverageThrough:null};
 const last=requiredYears.filter(year=>years.has(year)).at(-1);
 return {
  status:requiredYears.every(year=>years.has(year))?'ok':'partial',
  coverageFrom:`${first}-01-01`, coverageThrough:`${last}-12-31`,
 };
}

export async function collectExchangeMarketCalendar({fetcher=fetch, now=new Date()}={}) {
 const checkedAt=now.toISOString(), checkedOn=inZone(now,'Asia/Taipei').date;
 const from=shiftDay(checkedOn,-1), until=shiftDay(checkedOn,45);
 const available = event => event.localDate>=from&&event.localDate<=until;
 const requiredYears=[...new Set([from.slice(0,4),until.slice(0,4)])];
 const providers=[
  [nyse,()=>download(fetcher,nyse.url,'text/html',6500).then(parseNyseHolidays)],
  [jpx,()=>download(fetcher,jpx.url,'text/html',6500).then(parseJpxHolidays)],
  [twse,()=>collectTwse(fetcher,requiredYears)],
 ];
 const collected=await Promise.all(providers.map(async ([venue,load])=>{
  const source={...venue,calendarType:'exchange',kinds:['holiday']};
  try {
   const result=await load();
   const horizon=annualHorizon(result,requiredYears);
   const records=new Map(result.events.filter(available).map(event=>[event.id,event]));
   return {...source,...horizon,checkedAt,checkedOn,events:[...records.values()]};
  } catch {
   return {...source,status:'unavailable',coverageFrom:null,coverageThrough:null,events:[]};
  }
 }));
 const knownKrx=OFFICIAL_EXCHANGE_EVENTS.filter(row=>row.market==='KR');
 const events=knownKrx.filter(available).map(row=>exchangeEvent(krx,row.localDate,row.title.en,row.title['zh-hant']));
 return [...collected,{
  ...krx,calendarType:'exchange',kinds:['holiday'],status:'snapshot',
  checkedOn:knownKrx[0]?.checkedOn??null,
  coverageFrom:'2026-12-25',coverageThrough:'2027-01-03',events,
 }];
}
