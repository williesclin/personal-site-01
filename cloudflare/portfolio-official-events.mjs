const dateParts = new Map([
 ['America/New_York', new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})],
 ['Asia/Taipei', new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})],
 ['Asia/Tokyo', new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})],
 ['Asia/Seoul', new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})],
]);
const months = 'January February March April May June July August September October November December'.split(' ');
const two = value => String(value).padStart(2, '0');
const dateKey = (year, month, day) => `${year}-${two(month)}-${two(day)}`;
const monthIndex = value => value.length>=3 ? months.findIndex(month => month.toLowerCase().startsWith(value.toLowerCase().replace(/\.$/, ''))) + 1 : 0;
const bi = (en, zh) => ({en, zh});

const bls = {id:'us-bls', name:'U.S. Bureau of Labor Statistics',market:'US',url:'https://www.bls.gov/schedule/'};
const blsCalendarUrl='https://www.bls.gov/schedule/news_release/bls.ics';
const fed = {id:'us-fed', name:'Federal Reserve',market:'US',url:'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'};
const dgbas = {id:'tw-dgbas', name:'Taiwan DGBAS',market:'TW',url:'https://eng.stat.gov.tw/News_NoticeCalendar_EN.aspx?n=4011&Dept=4527'};
const cbc = {id:'tw-cbc', name:'Central Bank of Taiwan',market:'TW',url:'https://www.cbc.gov.tw/tw/lp-357-1.html'};
const cbcExtendedIndex='https://www.cbc.gov.tw/tw/lp-357-1-1-60.html';

const blsSeries = {
 cpi: {kind:'inflation',title:bi('U.S. CPI','美國消費者物價指數（CPI）'),label:'Consumer Price Index'},
 ppi: {kind:'inflation',title:bi('U.S. PPI','美國生產者物價指數（PPI）'),label:'Producer Price Index'},
 empsit: {kind:'labor',title:bi('U.S. nonfarm payrolls','美國非農就業'),label:'Employment Situation'},
 jolts: {kind:'labor',title:bi('U.S. job openings (JOLTS)','美國職缺報告（JOLTS）'),label:'Job Openings and Labor Turnover Survey'},
};
const taiwanSeries = {
 166: {id:'cpi',kind:'inflation',title:bi('Taiwan CPI','台灣消費者物價指數（CPI）'),indicator:{sid:'t.2',n:'4201',series:'CPI Change Rate',unit:'(yoy, %)',suffix:'% YoY'}},
 149: {id:'jobs',kind:'labor',title:bi('Taiwan unemployment','台灣失業率'),indicator:{sid:'t.3',n:'4202',series:'Unemployment Rate',unit:'(%)',suffix:'%'}},
 1331:{id:'gdp-advance',kind:'growth',title:bi('Taiwan advance GDP estimate','台灣 GDP 概估')},
 158: {id:'gdp',kind:'growth',title:bi('Taiwan GDP','台灣 GDP')},
 107: {id:'trade',kind:'trade',title:bi('Taiwan exports and imports','台灣進出口貿易統計')},
};
const fedMeeting = {kind:'policy',title:bi('Federal Reserve rate decision','聯準會利率決策')};
const cbcMeeting = {kind:'policy',title:bi('Taiwan central bank rate decision','台灣央行理監事會議及利率決策')};
const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—'};

function decodeHtml(input) {
 return input.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(whole,code) => {
  if(code[0] !== '#')return entities[code.toLowerCase()] ?? whole;
  const number=code[1].toLowerCase()==='x' ? Number.parseInt(code.slice(2),16) : Number(code.slice(1));
  return number<=0x10ffff ? String.fromCodePoint(number) : whole;
 });
}
function htmlText(input) {
 return decodeHtml(input.replace(/<[^>]+>/g,' ')).replace(/\s+/g,' ').trim();
}

function inZone(ms, zone) {
 const parts=Object.fromEntries(dateParts.get(zone).formatToParts(ms).map(part=>[part.type,part.value]));
 return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};
}
function isoDate(value) {
 return /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
}
function wallTime(date, time, zone) {
 if(!isoDate(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const requested=Date.parse(`${date}T${time}Z`);
 let ms=requested;
 for(let turn=0;turn<2;turn++){
  const local=inZone(ms,zone);
  ms+=requested-Date.parse(`${local.date}T${local.time}Z`);
 }
 const local=inZone(ms,zone);
 return local.date===date&&local.time===time ? new Date(ms).toISOString() : null;
}
function shiftDay(day, offset) {
 return new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
}
function periodMonth(input) {
 const parts=input.match(/^([A-Za-z]+)\.?\s+(20\d{2})$/);
 const month=parts ? monthIndex(parts[1]) : 0;
 return month ? `${parts[2]}-${two(month)}` : null;
}
function englishDate(input) {
 const parts=input.match(/^([A-Za-z]+)\.?\s+(\d{1,2}),\s+(20\d{2})$/);
 if(!parts)return null;
 const value=dateKey(parts[3],monthIndex(parts[1]),parts[2]);
 return isoDate(value) ? value : null;
}
function hour12(input) {
 const parts=input.match(/^(\d{1,2}):([0-5]\d)\s*([ap])\.?m\.?$/i);
 if(!parts||Number(parts[1])>12||Number(parts[1])<1)return null;
 return `${two(Number(parts[1])%12+(parts[3].toLowerCase()==='p'?12:0))}:${parts[2]}`;
}

function makeEvent(source,series,key,date,time,url,period=null) {
 const timeZone=source.market==='US' ? 'America/New_York' : 'Asia/Taipei';
 const startsAt=time ? wallTime(date,time,timeZone) : null;
 return {id:`${source.id}-${key}`,market:source.market,kind:series.kind,title:series.title,period,localDate:date,startsAt,timeZone,
  status:startsAt?'scheduled':'time-tbd',source:{id:source.id,name:source.name,url},prior:null,actual:null};
}

async function download(fetcher,url,accept='text/html',timeout=10000) {
 const response=await fetcher(url,{signal:AbortSignal.timeout(timeout),headers:{accept,'user-agent':'QuantPathLabs-Calendar/1.0 (+https://quantpathlabs.com/)'}});
 if(!response.ok||!response.body||(response.url&&new URL(response.url).origin!==new URL(url).origin)) throw new Error('official-source-http');
 const maxBytes=2_000_000;
 if(Number(response.headers.get('content-length'))>maxBytes)throw new Error('official-source-large');
 const reader=response.body.getReader(), decoder=new TextDecoder();
 let total=0, text='';
 try{
  for(;;){
   const {done,value}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>maxBytes){await reader.cancel();throw new Error('official-source-large');}
   text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
 }finally{reader.releaseLock();}
}
async function optional(promise,defaultValue=null) {
 try{return await promise;}catch{return defaultValue;}
}

export {download, englishDate, hour12, htmlText, inZone, isoDate, monthIndex, shiftDay, wallTime};

function documentUrl(path,origin,pattern) {
 try{
  const url=new URL(decodeHtml(path),origin);
  return url.origin===new URL(origin).origin&&pattern.test(url.pathname) ? url.href : null;
 }catch{return null;}
}

export function parseBlsAnnualSchedule(html,year,url) {
 if(!html.includes(`Schedule of Selected Releases ${year}`))throw new Error('bls-calendar-unrecognized');
 const events=[];
 for(const [,row] of html.matchAll(/<tr\b[^>]*class="release-list-(?:even|odd)-row"[^>]*>([\s\S]*?)<\/tr>/gi)){
  const [released,clock,description]=Array.from(row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi),match=>htmlText(match[1]));
  const item=description?.match(/^(.+?) for ([A-Za-z]+ 20\d{2})$/);
  const definition=item&&Object.entries(blsSeries).find(([,series])=>series.label===item[1]);
  const period=item&&periodMonth(item[2]),date=released&&englishDate(released.replace(/^\w+,\s*/,''));
  if(!period||!date||!definition||Number(date.slice(0,4))!==year)continue;
  const [key,series]=definition;
  events.push(makeEvent(bls,series,`${key}-${period}`,date,clock&&hour12(clock),url,period));
 }
 if(!events.length)throw new Error('bls-calendar-empty');
 return events;
}

export function parseBlsSubscription(text) {
 if(!text.includes('BEGIN:VCALENDAR')||!text.includes('Bureau of Labor Statistics')||!text.includes('END:VCALENDAR'))throw new Error('bls-subscription-unrecognized');
 const unfolded=text.replace(/\r?\n[ \t]/g,'');
 const events=[];
 for(const [,entry] of unfolded.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)\r?\nEND:VEVENT/g)){
  const label=entry.match(/^SUMMARY:([^\r\n]+)$/m)?.[1];
  const series=Object.entries(blsSeries).find(([,definition])=>definition.label===label?.trim());
  const uid=entry.match(/^UID:([A-Za-z0-9._@-]{1,120})\s*$/m)?.[1];
  const time=entry.match(/^DTSTART(?:;TZID=(US-Eastern|America\/New_York)|;VALUE=DATE)?:((20\d{2})(\d{2})(\d{2}))(?:T(\d{2})(\d{2})\d{2}(Z)?)?\s*$/m);
  if(!series||!uid||!time)continue;
  const [key,definition]=series;
  const date=dateKey(time[3],time[4],time[5]);
  if(!isoDate(date))continue;
  let local={date,time:time[6]&&time[7]?`${time[6]}:${time[7]}`:null};
  if(time[8]&&local.time){
   const stamp=Date.parse(`${date}T${local.time}Z`);
   if(!Number.isFinite(stamp))continue;
   local=inZone(stamp,'America/New_York');
  }else if(!time[1]&&local.time){continue;}
  const event=makeEvent(bls,definition,`${key}-ical-${uid}`,local.date,local.time,blsCalendarUrl);
  if(/^STATUS:CANCELLED\s*$/m.test(entry))event.status='cancelled';
  events.push(event);
 }
 if(!events.length)throw new Error('bls-subscription-empty');
 return events;
}

export function parseBlsRelease(html,event,key) {
 const pre=html.match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/i)?.[1];
 if(!pre)return null;
 const excerpt=htmlText(pre.slice(0,4200));
 const published=excerpt.match(/\(ET\)\s+[A-Za-z]+,\s+([A-Za-z]+ \d{1,2}, 20\d{2})/)?.[1];
 const [year, month]=event.period.split('-');
 const reference=new RegExp(`(?:INDEX(?:ES)?|SITUATION|TURNOVER)\\s*[-–—�]+\\s*${months[Number(month)-1]} ${year}`,'i');
 if(!published||englishDate(published)!==event.localDate||!reference.test(excerpt))return null;
 if(key==='cpi'){
  const value=excerpt.match(/all items index (increased|rose|declined|decreased|fell) ([\d.]+) percent for the 12 months/i)
   ?? excerpt.match(/over the last 12 months,? the all items index (increased|rose|declined|decreased|fell) ([\d.]+) percent/i);
  return {actual:value ? `${/declined|decreased|fell/i.test(value[1])?'-':''}${value[2]}% YoY` : null};
 }
 if(key==='ppi'){
  const value=excerpt.match(/index for final demand (increased|decreased|declined|fell|rose) ([\d.]+) percent for the 12 months/i);
  return {actual:value ? `${/decreased|declined|fell/i.test(value[1])?'-':''}${value[2]}% YoY` : null};
 }
 if(key==='jolts'){
  const value=excerpt.match(/(?:number of job openings|job openings)(?: was| were)?[^.]{0,80}?\b([\d.]+) million\b/i)?.[1];
  return {actual:value ? `${value}M` : null};
 }
 const value=excerpt.match(/total nonfarm payroll employment (rose|increased|declined|decreased|fell|edged up|edged down) (?:by )?([\d,]+)/i);
 return {actual:value ? `${/declined|decreased|fell|down/i.test(value[1])?'-':'+'}${value[2]}` : null};
}

function parseBlsLatest(html,key,url) {
 const pre=html.match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/i)?.[1];
 if(!pre)return null;
 const excerpt=htmlText(pre.slice(0,4200));
 const raw=excerpt.match(/(\d{1,2}:\d{2} [ap]\.m\.)\s+\(ET\)\s+[A-Za-z]+,\s+([A-Za-z]+ \d{1,2}, 20\d{2})/);
 const reference=excerpt.match(/(?:INDEX(?:ES)?|SITUATION|TURNOVER)\s*[-–—�]+\s*([A-Za-z]+ 20\d{2})/i)?.[1];
 const date=raw&&englishDate(raw[2]),period=reference&&periodMonth(reference);
 if(!date||!period)return null;
 return makeEvent(bls,blsSeries[key],`${key}-${period}`,date,hour12(raw[1]),url,period);
}

function previousPeriod(period) {
 const day=period&&/^(20\d\d)-(0[1-9]|1[0-2])$/.test(period) ? shiftDay(`${period}-01`,-1) : null;
 return day?.slice(0,7) ?? null;
}
function isPast(event,now){
 return event.startsAt ? Date.parse(event.startsAt)<=now : event.localDate<inZone(now,event.timeZone).date;
}

async function loadBls(fetcher,from,until,now) {
 const years=new Set([Number(from.slice(0,4)),Number(until.slice(0,4))]);
 const annual=await Promise.all(Array.from(years,year=>{
  const url=`https://www.bls.gov/schedule/${year}/home.htm`;
  return optional(download(fetcher,url,'text/html',6500).then(html=>parseBlsAnnualSchedule(html,year,url)));
 }));
 const events=annual.filter(Boolean).flat();
 if(annual.some(result=>!result)){
  const subscription=await optional(download(fetcher,blsCalendarUrl,'text/calendar').then(parseBlsSubscription),[]);
  for(const event of subscription){
   const existing=events.find(row=>row.localDate===event.localDate&&row.title.en===event.title.en);
   if(!existing)events.push(event);
   else if(event.status==='cancelled')existing.status='cancelled';
  }
 }
 if(!events.length)throw new Error('bls-calendar-unavailable');
 const relevant=events.filter(event=>event.localDate>=from&&event.localDate<=until);
 if(!relevant.length)return [];
 const published=await Promise.all(Object.keys(blsSeries).map(async key=>{
  const latestUrl=`https://www.bls.gov/news.release/${key}.nr0.htm`;
  const latestHtml=await optional(download(fetcher,latestUrl));
  const latest=latestHtml&&parseBlsLatest(latestHtml,key,latestUrl);
  const result=latest&&isPast(latest,now)&&parseBlsRelease(latestHtml,latest,key);
  if(!result)return null;
  const matched=relevant.find(row=>row.id===latest.id||(!row.period&&row.localDate===latest.localDate&&row.title.en===latest.title.en));
  const update={status:'released',actual:result.actual,source:latest.source};
  if(matched&&matched.status!=='cancelled')Object.assign(matched,update);
  return {key,period:latest.period,actual:result.actual};
 }));
 return relevant.map(event=>({...event,prior:published.find(latest=>latest&&event.id.startsWith(`${bls.id}-${latest.key}-`)&&latest.period===previousPeriod(event.period))?.actual ?? null}));
}

export function parseFedSchedule(html,years) {
 const headings=Array.from(html.matchAll(/>(20\d{2})\s+FOMC Meetings<\/a>/g));
 if(!headings.length)throw new Error('fed-calendar-unrecognized');
 const meetings=[];
 for(const [index,heading] of headings.entries()){
  const year=Number(heading[1]);
  if(!years.has(year))continue;
  const section=html.slice(heading.index,headings[index+1]?.index ?? html.length);
  const pattern=/fomc-meeting__month[^>]*>\s*<strong>([^<]+)<\/strong>\s*<\/div>\s*<div[^>]*fomc-meeting__date[^>]*>([^<]+)<\/div>/gi;
  const rows=Array.from(section.matchAll(pattern));
  if(!rows.length)break;
  for(const [ordinal,row] of rows.entries()){
   const dateField=htmlText(row[2]).match(/^(?:\d{1,2}\s*[-–]\s*)?(\d{1,2})\s*\*?$/);
   const date=dateField&&dateKey(year,monthIndex(htmlText(row[1])),dateField[1]);
   if(!date||!isoDate(date))continue;
   const next=rows[ordinal+1]?.index ?? section.length;
   const current=section.slice(row.index,next);
   const press=current.match(/<a\b[^>]*href="(\/newsevents\/pressreleases\/monetary\d{8}a\.htm)"[^>]*>HTML<\/a>/i)?.[1];
   const statementUrl=press ? documentUrl(press,fed.url,/^\/newsevents\/pressreleases\/monetary\d{8}a\.htm$/) : null;
   meetings.push({event:makeEvent(fed,fedMeeting,`decision-${year}-${ordinal+1}`,date,null,fed.url),statementUrl});
  }
 }
 if(!meetings.length)throw new Error('fed-calendar-empty');
 return meetings;
}
export function parseFedMonthTime(html,date) {
 const [year,month,day]=date.split('-');
 if(!html.includes(`Calendar: ${months[Number(month)-1]} ${year}`))return null;
 const row=/<div class="col-xs-2">\s*<p>([^<]+)<\/p>\s*<\/div>\s*<div class="col-xs-7">\s*<p>FOMC Meeting<\/p>([\s\S]*?)<div class="col-xs-3">\s*<p>(\d{1,2})<\/p>/gi;
 for(const [,clock,,dateOfMeeting] of html.matchAll(row)){
  if(Number(dateOfMeeting)===Number(day))return hour12(clock.trim());
 }
 return null;
}
export function parseFedStatement(html,event) {
 const published=html.match(/<p class="article__time">([^<]+)<\/p>/i)?.[1];
 if(!published||englishDate(published.trim())!==event.localDate||!html.includes('FOMC statement'))return null;
 const range=htmlText(html).match(/target range for the federal funds rate (?:at|to|of)\s+([\d.]+(?:-\d\/\d)?(?:[¼½¾])?\s+to\s+[\d.]+(?:-\d\/\d)?(?:[¼½¾])?)\s+percent/i);
 return {actual:range ? `${range[1]}%` : null};
}
async function loadFed(fetcher,from,until,now) {
 const years=new Set([Number(from.slice(0,4)),Number(until.slice(0,4))]);
 const rows=parseFedSchedule(await download(fetcher,fed.url),years).sort((a,b)=>a.event.localDate.localeCompare(b.event.localDate));
 const nearby=rows.filter(({event})=>event.localDate>=from&&event.localDate<=until);
 const checked=rows.filter(({event,statementUrl})=>statementUrl&&isPast(event,now)).slice(-2);
 await Promise.all([...checked.map(async ({event,statementUrl})=>{
  const statement=await optional(download(fetcher,statementUrl).then(html=>parseFedStatement(html,event)));
  if(statement){event.status='released';event.actual=statement.actual;event.source.url=statementUrl;}
 }),...nearby.map(async ({event})=>{
  const [year,month]=event.localDate.split('-');
  const url=`https://www.federalreserve.gov/newsevents/${year}-${months[Number(month)-1].toLowerCase()}.htm`;
  const time=await optional(download(fetcher,url).then(html=>parseFedMonthTime(html,event.localDate)));
  if(time){
   event.startsAt=wallTime(event.localDate,time,event.timeZone);
   if(event.status!=='released')event.status='scheduled';
   if(event.source.url===fed.url)event.source.url=url;
  }
 })]);
 return nearby.map(({event})=>({...event,prior:checked.map(row=>row.event).filter(other=>other.localDate<event.localDate&&other.actual).at(-1)?.actual ?? null}));
}

function dgbasPeriod(label) {
 const clean=label?.trim().replace(/^\(|\)$/g,'') ?? '';
 return periodMonth(clean) ?? (clean || null);
}
function parseDgbasHtml(html) {
 const dataText=html.match(/\bvar VueData\s*=\s*(\{[\s\S]*?\})\s*;?\s*<\/script>/)?.[1];
 if(!dataText)throw new Error('dgbas-calendar-unrecognized');
 const data=JSON.parse(dataText);
 if(!Array.isArray(data.list)||!Number.isInteger(data.year)||data.year<2000||data.year>2099||
  !Number.isInteger(data.month)||data.month<1||data.month>12||data.showtype!==0) throw new Error('dgbas-calendar-invalid');
 return data;
}
export function parseDgbasSchedule(html,url,requiredSeries) {
 const data=parseDgbasHtml(html),events=[];
 const covered=new Set();
 for(const series of data.list){
  const itemUrl=documentUrl(series.ContentUrl,dgbas.url,/^\/News_NoticeCalendar_Content_EN_temp\.aspx$/);
  if(!itemUrl)continue;
  const attached=new URL(itemUrl).searchParams.get('MetaI_D');
  const definition=taiwanSeries[attached];
  if(!definition||!requiredSeries.includes(definition.id)||series.timedatas?.length!==12)continue;
  covered.add(definition.id);
  for(const [index,entries] of series.timedatas.entries()){
   const monthOffset=data.month-1+index, year=data.year+Math.floor(monthOffset/12), month=monthOffset%12+1;
   for(const [ordinal,entry] of entries.entries()){
    if(!/^\d{1,2}$/.test(entry.date))continue;
    const date=dateKey(year,month,entry.date);
    if(!isoDate(date))continue;
    const period=dgbasPeriod(entry.notice);
    const quarter=period?.match(/Q([1-4])\s+(20\d{2})$/);
    const stablePeriod=quarter ? `${quarter[2]}-q${quarter[1]}`
     : period&&/^20\d{2}-\d{2}$/.test(period) ? period : `${year}-${two(month)}-${ordinal+1}`;
    const time=/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time) ? entry.time : null;
    events.push(makeEvent(dgbas,definition,`${definition.id}-${stablePeriod}`,date,time,url,period));
   }
  }
 }
 if(requiredSeries.some(id=>!covered.has(id)))throw new Error('dgbas-series-missing');
 return events;
}
export function parseDgbasResults(html,indicator) {
 const value=html.match(/id="ContentPlaceHolder1_hidChartData"\s+value="([^"]*)"/)?.[1];
 if(!value)throw new Error('dgbas-results-unrecognized');
 const dataset=JSON.parse(decodeHtml(value)).find(({Title,Unit})=>Title===indicator.series&&Unit===indicator.unit);
 if(!dataset||!Array.isArray(dataset.data))throw new Error('dgbas-results-series');
 const values=new Map();
 for(const row of dataset.data){
  const parts=row.Date?.match(/^(20\d{2})\/(\d{1,2})\/1$/);
  if(parts&&Number(parts[2])>0&&Number(parts[2])<=12&&typeof row.Title==='string'&&periodMonth(row.Title)&&/^-?\d+(?:\.\d+)?$/.test(row.Value)){
   values.set(`${parts[1]}-${two(parts[2])}`,`${row.Value}${indicator.suffix}`);
  }
 }
 return values;
}
async function loadDgbas(fetcher,from,until,now) {
 const [year,month]=from.split('-');
 const queries=[[4527,['jobs','cpi','gdp-advance','gdp']],['A07000000D',['trade']]];
 const primary=await Promise.all(queries.map(async ([dept,ids])=>{
  const url=`https://eng.stat.gov.tw/News_NoticeCalendar_EN.aspx?n=4011&Dept=${dept}&PageSize=100&year=${year}&month=${Number(month)}`;
  const html=await download(fetcher,url);
  return parseDgbasSchedule(html,url,ids);
 }));
 const events=primary.flat().filter(event=>event.localDate>=from&&event.localDate<=until);
 await Promise.all(Object.values(taiwanSeries).filter(series=>series.indicator).map(async series=>{
  const indicator=series.indicator;
  const url=`https://eng.stat.gov.tw/Point.aspx?sid=${indicator.sid}&n=${indicator.n}&sms=11713`;
  const values=await optional(download(fetcher,url).then(html=>parseDgbasResults(html,indicator)));
  if(!values)return;
  for(const event of events.filter(item=>item.id.startsWith(`${dgbas.id}-${series.id}-`))){
   event.prior=values.get(previousPeriod(event.period)) ?? null;
   if(event.period&&isPast(event,now)&&values.has(event.period)){
    event.actual=values.get(event.period);event.status='released';event.source.url=url;
   }
  }
 }));
 return events;
}

export function parseCbcIndex(html,years) {
 const annual=new Map(), decisions=new Map();
 for(const [,rawDate,href,link] of html.matchAll(/<li\b[^>]*>\s*(?:<span\b[^>]*>[\s\S]*?<\/span>\s*)?<time\b[^>]*>([^<]+)<\/time>\s*<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)){
  const title=htmlText(link),date=rawDate.trim();
  const url=documentUrl(href,cbc.url,/^\/tw\/cp-357-\d+-[a-f\d]+-1\.html$/);
  if(!url||!isoDate(date))continue;
  const announcement=title.match(/^(\d{3})年中央銀行理監事聯席會議預定日期$/);
  if(announcement){
   const year=Number(announcement[1])+1911;
   if(years.has(year)&&!annual.has(year))annual.set(year,url);
  }else if(/^中央銀行理監事聯席會議決議(?:新聞稿)?$/.test(title)){
   if(!decisions.has(date))decisions.set(date,url);
  }
 }
 if(!annual.size)throw new Error('cbc-list-missing');
 return {annual,decisions};
}
export function parseCbcSchedule(html,url,year) {
 const localYear=year-1911;
 const title=html.match(/<h2 class="title">([\s\S]*?)<\/h2>/i)?.[1];
 if(!title||htmlText(title)!==`${localYear}年中央銀行理監事聯席會議預定日期`)throw new Error('cbc-notice-unrecognized');
 const events=[];
 for(const match of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)){
  const date=htmlText(match[1]).match(new RegExp(`^${localYear}年(\\d{1,2})月(\\d{1,2})日$`));
  if(!date)continue;
  const localDate=dateKey(year,date[1],date[2]);
  if(isoDate(localDate))events.push(makeEvent(cbc,cbcMeeting,`decision-${year}-q${Math.ceil(Number(date[1])/3)}`,localDate,null,url));
 }
 if(!events.length)throw new Error('cbc-notice-empty');
 return events;
}
export function parseCbcStatement(html,date) {
 const published=html.match(/<div class="publish_time">[\s\S]*?<time>([^<]+)<\/time>/)?.[1];
 if(published?.trim()!==date||!html.includes('理監事聯席會議決議'))return null;
 const sentence=htmlText(html).match(/本行重貼現率、擔保放款融通利率及短期融通利率[^。]{0,140}?分別[^。]{0,40}?年息\s*(\d+(?:\.\d+)?)\s*[%％]/);
 return {actual:sentence ? `${sentence[1]}%` : null};
}

async function loadCbc(fetcher,from,until,now) {
 const years=new Set([Number(from.slice(0,4)),Number(until.slice(0,4))]);
 const readIndex=url=>download(fetcher,url).then(html=>parseCbcIndex(html,years));
 const {annual,decisions}=await optional(readIndex(cbc.url)) ?? await readIndex(cbcExtendedIndex);
 const [schedules,published]=await Promise.all([Promise.all(Array.from(annual,async ([year,url])=>parseCbcSchedule(await download(fetcher,url),url,year))),
  Promise.all(Array.from(decisions).filter(([date])=>date<=inZone(now,'Asia/Taipei').date)
  .sort(([a],[b])=>b.localeCompare(a)).slice(0,2).map(async ([date,url])=>{
   const result=await optional(download(fetcher,url).then(html=>parseCbcStatement(html,date)));
   return {date,url,result};
  }))]);
 const nearby=schedules.flat().filter(event=>event.localDate>=from&&event.localDate<=until);
 for(const {date,url,result} of published){
  if(result&&date>=from&&date<=until){
   const [year,month]=date.split('-');
   const id=`decision-${year}-q${Math.ceil(Number(month)/3)}`;
   const event=nearby.find(row=>row.id===`${cbc.id}-${id}`);
   const actual={...makeEvent(cbc,cbcMeeting,id,date,null,url),status:'released',actual:result.actual};
   if(event)Object.assign(event,actual);
   else nearby.push(actual);
  }
 }
 return nearby.map(event=>({...event,prior:published.find(other=>other.date<event.localDate&&other.result?.actual)?.result.actual ?? null}));
}

export async function collectOfficialEvents({fetcher=fetch,now=new Date()}={}) {
 const today=inZone(now,'Asia/Taipei').date;
 const from=shiftDay(today,-45),until=shiftDay(today,45);
 const deadline=AbortSignal.timeout(16000);
 const timedFetch=(url,options)=>fetcher(url,{...options,signal:AbortSignal.any([deadline,options.signal])});
 const collectors=[[bls,loadBls],[fed,loadFed],[dgbas,loadDgbas],[cbc,loadCbc]];
 const sources=await Promise.all(collectors.map(async ([source,collect])=>{
  const events=await optional(collect(timedFetch,from,until,now));
  const unique=new Map(events?.map(event=>[event.id,event]));
  return {...source,status:events?'ok':'unavailable',events:Array.from(unique.values()).sort((a,b)=>a.localDate.localeCompare(b.localDate)||a.id.localeCompare(b.id))};
 }));
 return {sources};
}
