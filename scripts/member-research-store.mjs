import {DatabaseSync} from 'node:sqlite';
import {existsSync,readFileSync,chmodSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {mapDay,checkedPosition} from '../cloudflare/member-desk.mjs';
export {checkedPosition};
import {offsetDay} from '../app/member-desk/model.mjs';

const folder=fileURLToPath(new URL('../.member-preview/',import.meta.url));
const path=resolve(folder,'research.sqlite');
export function readResearch(namespace,dbFile=path){
 if(!existsSync(dbFile))return null;
 const db=new DatabaseSync(dbFile,{readOnly:true});
 try{
  const record=db.prepare('select snapshot from member_cache where scope=?').get(namespace);
  return record?JSON.parse(record.snapshot):null;
 }finally{db.close()}
}
export function importResearch(input,namespace,dbFile=path){
 if(!namespace||input.namespace!==namespace||!input.batches.length||!Array.isArray(input.positions))throw Error('Invalid member snapshot');
 let batches=input.batches.map((v,i)=>mapDay(v,i===0?input.meta||[]:[]));
 for(let i=1;i<batches.length;i++)if(batches[i-1].day<=batches[i].day)throw Error('Check date order');
 const positions=input.positions.map(checkedPosition);
 if(new Set(positions.map(p=>p.market+':'+p.symbol)).size!==positions.length)throw Error('Duplicate holdings');
 const db=new DatabaseSync(dbFile);
 try{
  chmodSync(dbFile,0o600);
  db.exec('create table if not exists member_cache(scope text primary key, snapshot text not null)');
  db.exec('begin immediate');
  const prev=db.prepare('select snapshot from member_cache where scope=?').get(namespace);
  const priorSnapshot=prev&&JSON.parse(prev.snapshot);
  const saved=priorSnapshot?.batches||[];
  if(priorSnapshot?.sourceTime&&!(Date.parse(input.sourceTime)>=Date.parse(priorSnapshot.sourceTime)))throw Error('Older member data refused');
  if(saved.length&&saved[0].day>batches[0].day)throw Error('Older snapshot refused');
  const days=new Map(saved.map(batch=>[batch.day,batch]));
  for(const batch of batches){
   const prior=days.get(batch.day);
   if(prior&&Date.parse(prior.run.savedAt)>Date.parse(batch.run.savedAt))throw Error('Older snapshot refused');
   days.set(batch.day,batch);
  }
  const start=offsetDay(batches[0].day,-6);
  batches=[...days.values()].filter(batch=>batch.day>=start).sort((a,b)=>b.day.localeCompare(a.day));
  const inventory={...priorSnapshot?.inventory};
  for(const [day,items] of Object.entries(input.inventory||{})){
   if(!/^\d{4}-\d\d-\d\d$/.test(day)||day>=batches[0].day||day<start||!items.length)throw Error('Invalid inventory history');
   const clean=items.map(checkedPosition);
   if(new Set(clean.map(p=>p.market+':'+p.symbol)).size!==clean.length)throw Error('Duplicate daily holdings');
   // The member journal contains US shares only. Retain known cost for the same lot size.
   inventory[day]=[...clean.map(p=>{
    const old=inventory[day]?.find(x=>x.market===p.market&&x.symbol===p.symbol&&x.quantity===p.quantity);
    return {...p,unitCost:p.unitCost??old?.unitCost??null};
   }),...(inventory[day]||[]).filter(p=>p.market==='TW')];
  }
  inventory[batches[0].day]=positions;
  for(const day of Object.keys(inventory))if(day<start)delete inventory[day];
  const snapshot={batches,positions,inventory,member:input.member,sourceTime:input.sourceTime,syncedAt:new Date().toISOString()};
  db.prepare('insert into member_cache(scope,snapshot) values (?,?) on conflict(scope) do update set snapshot=excluded.snapshot').run(namespace,JSON.stringify(snapshot));
  db.exec('commit');
  return snapshot;
 }finally{db.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const data=JSON.parse(readFileSync(0,'utf8'));
 const current=JSON.parse(readFileSync(resolve(folder,'account.json'),'utf8'));
 if(!current.enabled||current.plan!=='pro')throw Error('Expected enabled Pro member snapshot');
 const saved=importResearch(data,current.namespace);
 console.log(saved.syncedAt,saved.batches.length,'days',saved.positions.length,'holdings',saved.batches[0].listings.length,'valuations');
}
