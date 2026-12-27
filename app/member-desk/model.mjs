import {publicInstrumentProfiles} from '../instrument-catalog.mjs';
import {PLANS} from '../membership.mjs';

export const profiles = new Map(publicInstrumentProfiles.map(item=>[item.symbol,item]));
export function researchLocation(href,day,group){
  const url=new URL(href);
  if(day)url.searchParams.set('asOf',day);else url.searchParams.delete('asOf');
  if(group&&group!=='all')url.searchParams.set('group',group);else url.searchParams.delete('group');
  return url.pathname+url.search+url.hash;
}
export function offsetDay(day,n) {
  const d=new Date(day+'T00:00:00Z');
  d.setUTCDate(d.getUTCDate()+n);
  return d.toISOString().slice(0,10);
}
export function localDate(day) {return day.slice(5).replace('-','/')}
export function labelDay(day) {
  return '日一二三四五六'[new Date(day+'T00:00:00Z').getUTCDay()];
}
export function sourceURL(value) {
  try {
    const url=new URL(value);
    if(url.origin==='https://www.sec.gov' && url.pathname.startsWith('/Archives/edgar/') && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}
export function makeDraft(data,stored) {
  const valid = new Set([...profiles.keys(),...data.watchlist]);
  let list=Array.isArray(stored?.list)?stored.list:data.watchlist;
  if(data.online&&Array.isArray(stored?.sourceList)){
    // Respect browser-local edits while following upstream additions and removals.
    const original=new Set(stored.sourceList),current=new Set(data.watchlist);
    list=[...list.filter(s=>!original.has(s)||current.has(s)),...data.watchlist.filter(s=>!original.has(s))];
  }
  const events=new Set(data.events.map(e=>e.id));
  const uniq=(arr,check)=>[...new Set((Array.isArray(arr)?arr:[]).filter(check))];
  const clean=uniq(list,x=>valid.has(x)).slice(0,PLANS[data.plan].watch);
  return {
    ...(data.online?{sourceList:data.watchlist}:{}),list:clean, read:uniq(stored?.read,x=>events.has(x)), pins:uniq(stored?.pins,x=>clean.includes(x)),
    notes:Object.fromEntries(Object.entries(stored?.notes||{}).filter(([key,value])=>data.days.some(d=>d.day===key)&&typeof value==='string').map(([k,v])=>[k,v.slice(0,600)]))
  };
}
export function reporting(data,draft,day) {
  const start=offsetDay(day,-6);
  const from=offsetDay(day,-13);
  const tracked=new Set(draft.list);
  const events=[...new Map(data.events.filter(e=>e.day<=day && e.seen.slice(0,10)<=day && e.symbols.some(s=>tracked.has(s))).map(e=>[e.id,e])).values()]
    .sort((a,b)=>b.day.localeCompare(a.day)||b.seen.localeCompare(a.seen));
  const recent=events.filter(e=>e.day>=start);
  const today=recent.filter(e=>e.day===day);
  const unread=recent.filter(e=>!draft.read.includes(e.id));
  const rows=draft.list.map(symbol=>{
    const source=data.coverage.find(b=>b.symbol===symbol);
    const dates=new Set(source?.dates||[]);
    const matches=events.filter(e=>e.symbols.includes(symbol));
    const inWeek=matches.filter(e=>e.day>=start);
    const checked=(end)=>Array.from({length:7},(_,i)=>offsetDay(end,-i)).filter(t=>dates.has(t)).length;
    return {symbol, profile:profiles.get(symbol), source, matches, inWeek,
      previous:matches.filter(e=>e.day<start&&e.day>=from).length,
      checked:checked(day),before:checked(offsetDay(day,-7)),coversDay:dates.has(day),
      pinned:draft.pins.includes(symbol)};
  }).sort((a,b)=>Number(b.pinned)-Number(a.pinned));
  return {rows,events,recent,unread,today,start,day,checked:rows.filter(r=>r.coversDay).length,
    complete:rows.length>0&&rows.every(r=>r.checked===7),
    daily:data.days.find(d=>d.day===day)};
}
export function description(e) {
  if (e.title.includes('497')) return '先確認文件列出的基金與適用日期，再對照前一版的費用和投資限制。表單本身無法證明條款有變動。';
  if (e.title.includes('N-CEN')) return '從年度申報核對基金基本資料、營運安排與服務機構，並確認申報涵蓋的年度。';
  if (e.title.includes('N-CSR')) return '開啟股東報告，核對報告期間、費用和投資組合資料。';
  return '核對原始文件的適用標的、日期及前後差異。';
}
export const filingCode=e=>e?.title.match(/SEC ([A-Z0-9/-]+)/)?.[1]||'申報';
