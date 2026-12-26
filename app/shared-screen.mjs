// Validate again at the screen boundary. Shared data only flows in one direction.
const positive=x=>Number.isFinite(x)&&x>0&&x<1e9;
const dayOK=s=>/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;

export function sharedScreen(feed,day,batch,values,usSession) {
 const shared=new Map(), conflicts=new Set(),resolved=new Map(values);
 if(dayOK(day)&&feed?.day===day&&Array.isArray(feed.rows))for(const q of feed.rows){
  if(!q||!positive(q.close)||!dayOK(q.session)||q.session>day||q.session!==feed.sessions?.[q.market]||
    typeof q.symbol!=='string'||typeof q.name!=='string'||q.name.length>64)continue;
  if(q.market==='US'){
   if(q.venue!=='market-data-commercial'||!/^[A-Z][A-Z0-9.-]{0,11}$/.test(q.symbol)||q.session!==usSession||!feed.archived)continue;
  }else if(q.market!=='TW'||!['TPEx','TWSE'].includes(q.venue)||!/^[1-9]\d{3}$/.test(q.symbol))continue;
  const id=q.market+':'+q.symbol;
  if(conflicts.has(id))continue;
  if(shared.has(id)){conflicts.add(id);shared.delete(id);continue;}
  shared.set(id,{...q,lookupOnly:q.lookupOnly===true||feed.archived!==true});
 }
 for(const [id,q] of shared){
  const v=values.get(id);
  if(!v||v.market!==q.market||v.symbol!==q.symbol||v.asOf!==day||!v.persisted||v.publishedResearch||
   batch?.day!==day||batch.marketSessions?.[q.market]!==q.session)continue;
  if(v.quote&&v.quote.sessionDate!==q.session)continue;
  if(v.quote&&(!positive(v.quote.price)||Math.abs(v.quote.price-q.close)>=.0001)){
   conflicts.add(id);continue;
  }
  if(!q.lookupOnly&&v.status==='ready'&&v.scenarios&&!v.quote&&!v.missingDetails?.some(d=>['close-conflict','split-basis'].includes(d.key)))
   resolved.set(id,{...v,quote:{price:q.close,sessionDate:q.session}});
 }
 for(const id of conflicts){
  const v=values.get(id);
  shared.delete(id);
  if(v)resolved.set(id,{...v,quote:null,missingDetails:[...(v.missingDetails??[]),{key:'close-conflict'}]});
 }
 return {shared,resolved,conflicts};
}

// No score is calculated from private member data. Never substitute a rule for an AI run.
export function verifiedReview(q,c){
 const a=q?.review;
 if(!c||!a||q.lookupOnly||q.session!==c.session||q.close!==c.price||a.horizon!==60||
    !Number.isInteger(a.rank)||a.rank<1||a.rank>5000||typeof a.version!=='string'||
    !/^[a-zA-Z0-9._-]{1,48}$/.test(a.version)||!['clear','review'].includes(a.risk))return null;
 return a;
}
