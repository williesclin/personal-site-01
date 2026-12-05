const origin = 'https://www.twse.com.tw';
const route = '/zh/ETFortune/announcement';
const pageSize = 10;
const pageLimit = 24;
const collectorReceiptRequests = 4;
const sourceName = 'TWSE ETF announcement';
const issuers = new Map([['0050','A00005'],['006208','A00010']]);
const dateFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});

function validDay(value) {
 return /^20\d{2}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
}

function decode(value) {
 return value.replace(/&(amp|quot|apos|lt|gt|nbsp|#\d+|#x[0-9a-f]+);/gi,(entity,code)=>{
  const names = {amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '};
  if (code[0]!=='#') return names[code.toLowerCase()] ?? entity;
  const point = /^#x/i.test(code) ? parseInt(code.slice(2),16) : Number(code.slice(1));
  return point>0 && point<=0x10ffff ? String.fromCodePoint(point) : entity;
 });
}

function normalizedText(html) {
 return decode(html.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
}

export function parseTwseFundAnnouncementPage(html, offset) {
 const body = html.match(/<table\b[^>]*class="news-list"[^>]*>[\s\S]*?<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i)?.[1];
 if (body===undefined) throw Error('twse-etf-list-format');
 const records = [];
 let oldest = null;
 let rows = 0;
 for (const [,row] of body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
  const item = row.match(/<a\b[^>]*href="(\/zh\/ETFortune\/announcement\?[^"<>]+)"[^>]*>([\s\S]*?)<\/a>/i);
  if (!item) continue;
  const url = new URL(decode(item[1]),origin);
  const date = url.searchParams.get('date') ?? '';
  const publishedOn = date.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
  if (!validDay(publishedOn)) throw Error('twse-etf-list-format');
  rows++;
  if (!oldest || publishedOn<oldest) oldest=publishedOn;
  const symbol = url.searchParams.get('fund');
  if (!issuers.has(symbol)) continue;
  const company = url.searchParams.get('company');
  const seq = url.searchParams.get('seq') ?? '';
  const text = normalizedText(item[2]);
  if (company!==issuers.get(symbol) || !/^[1-9]\d{0,3}$/.test(seq) || !text) throw Error('twse-etf-list-format');
  records.push({id:`twse-etf-disclosure-${symbol}-${date}-${seq}`,symbol,publishedOn,text,
   url:`${origin}${route}?${new URLSearchParams({company,date,seq,fund:symbol,type:'all'})}`});
 }
 const nextHref = html.match(/<a\b[^>]*href="(\/zh\/ETFortune\/announcementList\?[^"<>]+)"[^>]*class="nextLink"/i)?.[1];
 if (!rows || rows>pageSize) throw Error('twse-etf-list-format');
 const next = nextHref ? Number(new URL(decode(nextHref),origin).searchParams.get('offset')) : null;
 if (next!==null && next!==offset+pageSize) throw Error('twse-etf-list-pagination');
 return {records,oldest,next};
}

function publicationAt(html, publishedOn) {
 const date = html.match(/<td class="t4">\s*(20\d{2}\.\d{2}\.\d{2})\s*<\/td>/i)?.[1];
 const time = html.match(/<td class="t6">\s*((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)\s*<\/td>/i)?.[1];
 if (!time || date?.replaceAll('.','-')!==publishedOn) throw Error('twse-etf-detail-format');
 return new Date(`${publishedOn}T${time}+08:00`).toISOString();
}

export async function loadTwseFundAnnouncements(download, now) {
 // The market-wide feed is paginated, and each disclosure's detail provides its actual Taipei timestamp.
 const oldestDay = dateFormat.format(new Date(now.getTime()-86400_000));
 const collected = new Map();
 let offset = 0;
 for (let page=0;page<pageLimit;page++) {
  const url = `${origin}/zh/ETFortune/announcementList${offset ? `?max=${pageSize}&offset=${offset}&type=all` : ''}`;
  const {records,oldest,next} = parseTwseFundAnnouncementPage(await download(url),offset);
  for (const record of records) if (record.publishedOn>=oldestDay) collected.set(record.id,record);
  if (oldest<oldestDay || next===null) {
   // Reserve the receipt write and both independent readbacks on the scheduled Worker.
   if (page+1+collected.size+collectorReceiptRequests>50) throw Error('twse-etf-list-capacity');
   const events = [];
   for (const {id,symbol,publishedOn,text,url} of collected.values()) {
    const publishedAt = publicationAt(await download(url),publishedOn);
    if (Date.parse(publishedAt)>now.getTime()+5*60_000) throw Error('twse-etf-detail-time');
    events.push({id,symbols:[symbol],kind:'fund-notice',titles:{en:`${symbol} issuer disclosure`,zh:text.slice(0,320)},
     publishedAt,publishedOn,eventOn:null,url,source:sourceName});
   }
   return events;
  }
  offset = next;
 }
 throw Error('twse-etf-list-incomplete');
}
