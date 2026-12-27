import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {readResearch,importResearch} from './member-research-store.mjs';
import {offsetDay,sourceURL} from '../app/member-desk/model.mjs';

const dir=fileURLToPath(new URL('../.member-preview/',import.meta.url));
const taipei=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
const validSymbol=s=>typeof s==='string'&&/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(s);
function settings(){
 const account=JSON.parse(readFileSync(resolve(dir,'account.json')));
 const {namespace,owner}=JSON.parse(readFileSync(resolve(dir,'sync-owner.json')));
 if(!/^[a-f0-9]{64}$/.test(owner)||!namespace||namespace!==account.namespace||!account.enabled||account.plan!=='pro')throw Error('Invalid local profile');
 return {namespace,owner};
}
export function syncPlan(){
 const {namespace,owner}=settings();
 const [,scope,info,batch]=readFileSync(new URL('member-research-read.sql',import.meta.url),'utf8')
   .replaceAll('$1',"'"+owner+"'").split(/^-- \w+\n/m);
 const cached=readResearch(namespace);
 const today=taipei();
 const queries=Object.fromEntries(Array.from({length:7},(_,i)=>{
  const day=offsetDay(today,-i);
  return [day,scope+batch.replace('$2',"'"+day+"'")];
 }));
 return {today,query:scope+info,queries,have:Object.fromEntries((cached?.batches||[]).map(b=>[b.day,[Date.parse(b.run.savedAt),b.listings.length]]))};
}
export function applySync({head,batches},binding,db,today=taipei()){
 const {namespace,owner}=binding;
 if(!owner||head?.owner!==owner||head.today!==today||!Number.isFinite(Date.parse(head.fetched))||
    new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date(head.fetched))!==today||
    !head.batches?.length||head.batches[0].day!==today||!head.days?.length||head.days[0].day!==today||
    !Array.isArray(head.positions)||!Array.isArray(head.history)||!Array.isArray(head.watchlist)||
    !head.watchlist.every(validSymbol)||!Array.isArray(head.coverage)||!Array.isArray(head.events)||
    !batches?.length||batches[0].day!==today)throw Error('No complete member data for today');
 const existing=readResearch(namespace,db);
 const expected=new Map(head.batches.map(b=>[b.day,b]));
 const received=new Map(batches.map(b=>[b.day,b]));
 if(expected.size!==head.batches.length||received.size!==batches.length||batches.some(b=>!expected.has(b.day)||b.owner!==owner))throw Error('Unexpected source or day');
 for(const [day,record] of expected){
  const val=received.get(day);
  const prior=existing?.batches.find(b=>b.day===day);
  if(day>today||day<offsetDay(today,-6)||!record.n||
     record.n!==(val?val.items?.length:prior?.listings.length)||
     Date.parse(record.saved)!==Date.parse(val?val.saved:prior?.run.savedAt))throw Error('Valuation manifest changed or incomplete');
 }
 const inventory={};
 for(const p of head.history){
  if(p.market!=='US'||!/^\d{4}-\d\d-\d\d$/.test(p.day))throw Error('Invalid journal');
  (inventory[p.day]??=[]).push(p);
 }
 const days=head.days.map(({day,captured,reports,assigned,complete,awaiting})=>{
  if(!/^\d{4}-\d\d-\d\d$/.test(day)||day>today||day<offsetDay(today,-6)||![reports,assigned,complete,awaiting].every(n=>Number.isInteger(n)&&n>=0)||complete+awaiting>assigned)throw Error('Invalid edition');
  return {day,captured,reports,assigned,complete,awaiting};
 });
 const coverage=head.coverage.map(({market,symbol,dates,last})=>{
  if(!head.watchlist.includes(symbol)||!Array.isArray(dates))throw Error('Unknown listing');
  return {market,symbol,dates,last};
 });
 const events=head.events.map(({id,symbols,url,title,original,day,seen})=>{
  if(!sourceURL(url)||!symbols.length||!symbols.every(s=>head.watchlist.includes(s))||![id,title,original,day,seen].every(s=>typeof s==='string'))throw Error('Invalid filing');
  return {id,symbols,url,title,original,day,seen};
 });
 const member={asOf:head.asOf,days,events,coverage,watchlist:head.watchlist};
 return importResearch({namespace,batches,positions:head.positions,inventory,member,sourceTime:head.fetched},namespace,db);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const mode=process.argv[2];
 if(mode==='plan')console.log(JSON.stringify(syncPlan()));
 else if(mode==='apply'){
  let json='';
  process.stdout.write('READY\n');
  process.stdin.setEncoding('utf8');
  for await(const part of process.stdin){
   json+=part;
   if(json.length>3_000_000)throw Error('Size limit exceeded');
   if(json.endsWith('\nEND\n')||json.endsWith('\r\nEND\r\n'))break;
  }
  let input;
  try{input=JSON.parse(decodeURIComponent(json.replace(/\s*END\s*$/,'').replace(/\s/g,'')))}catch{throw Error('Incomplete transfer')};
  const snapshot=applySync(input,settings());
  console.log(JSON.stringify({day:snapshot.batches[0].day,positions:snapshot.positions.length,history:Object.keys(snapshot.inventory).length,syncedAt:snapshot.syncedAt}));
 }else throw Error('Specify plan or apply');
}
