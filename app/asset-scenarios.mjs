import {holdingMarketData,savedDailyListings} from './portfolio-action-view.mjs';
import {sharedScreen} from './shared-screen.mjs';
import {screenRows,validDay} from './value-screen.mjs';

// The same eligibility rules as the screener. Only return the requested listing's display fields.
export function scenarioSummary(journal,feed,market,symbol,day){
 const batch=journal?.valuations;
 if(journal?.valuationStatus!=='available'||!validDay(day)||batch?.day!==day||!Array.isArray(batch.listings))return {state:'batch'};
 const id=market+':'+symbol;
 const matches=batch.listings.filter(v=>v?.symbol===symbol&&v.market===market);
 if(matches.length!==1)return {state:matches.length?'duplicate':'absent'};
 const v=matches[0];
 const usSession=journal.expected_session??journal.daily_evidence?.expected_session??journal.ai_history?.expected_session;
 const snapshot=journal.daily_evidence;
 const captured=Array.isArray(snapshot?.listings)?savedDailyListings(snapshot,day).get(id):null;
 const {valuation}=holdingMarketData({market,symbol,day,session:market==='TW'?batch.marketSessions?.TW:usSession,
  valuation:v,captured,positionClose:null});
 const {shared,resolved,conflicts}=sharedScreen(feed,day,batch,new Map([[id,valuation]]),usSession);
 if(conflicts.has(id))return {state:'conflict'};
 const options={day,market,usSession,batch:{...batch,listings:matches},values:resolved,shared,threshold:20};
 const find=kind=>screenRows({...options,kind}).results.find(x=>x.id===id);
 const row=find('all')||find('pending');
 if(!row?.model)return {state:row?.reason||'model'};
 const {bear,base,bull,session}=row.model,c=row.comparison;
 return {state:c?'ready':row.reason,day,session,currency:v.currency,price:c?.price??null,
  levels:[bear,base,bull],gaps:c?[c.downsideCase,c.discount,c.upsideCase]:null,
  basis:v.assumptions?.basis,risk:v.invalidation,filing:v.filingDate};
}
