import {withPublishedPortfolioResearch} from './portfolio-valuation.mjs';

export function mapDay(summary,meta=[]){
 const {day,us,tw,saved,n,items}=summary;
 if(!Number.isFinite(Date.parse(day))||!Number.isFinite(Date.parse(saved))||!n||n!==items.length)throw Error('Incomplete daily data');
 const ids=new Set();
 const listings=items.map(row=>{
  const [market,symbol,method,status,currency,asOf,marketSession,sessionDate,price,bear,base,bull,firstBuy,add,deepBuy,trim,trimUpper,reentry,filingDate,missing,multiple,growth,period,proof,baseEps,inputs,bearGrowth,bearMultiple]=row;
  const id=market+':'+symbol;
  if(ids.has(id)||asOf!==day||!['US','TW'].includes(market)||!/^([A-Z0-9.-]{1,12})$/.test(symbol))throw Error('Invalid or duplicate listing');
  ids.add(id);
  const facts=meta.find(x=>x.market===market&&x.symbol===symbol);
  const metric=key=>Number.isFinite(inputs?.[key])?inputs[key]:null;
  const evidence={bearGrowth:Number.isFinite(bearGrowth)?bearGrowth:null,bearMultiple:Number.isFinite(bearMultiple)?bearMultiple:null,
   baseEps:Number.isFinite(baseEps)?baseEps:null,reportedEps:metric('eps'),normalizedEps:metric('normalizedEps'),
   revenueGrowth:metric('growth'),freeCash:metric('cashFlow')??metric('fcf'),operatingCash:metric('operatingCashFlow'),capex:metric('capitalExpenditure')};
  return {market,symbol,method,status,currency,asOf,marketSession,persisted:true,evidence,
   quote:price!=null?{sessionDate,price}:null,scenarios:base?{bear,base,bull}:null,
   levels:trim?{firstBuy,add,deepBuy,trim,trimUpper,reentry}:null,filingDate,
   missingDetails:(missing||[]).map(key=>({key})),multiple,growth,financialPeriod:period??facts?.period,proof:proof??facts?.proof,eps:facts?.eps};
 });
 // Apply the same split-basis exclusions as the production Worker before any ranking.
 return withPublishedPortfolioResearch({day,marketSessions:{US:us,TW:tw},run:{savedAt:saved},listings},day);
}
export function checkedPosition(p){
 if(!['US','TW'].includes(p.market)||!/^[A-Z0-9][A-Z0-9.-]{0,11}$/.test(p.symbol)
  ||!Number.isFinite(p.quantity)||p.quantity<=0||p.quantity>=2e11||
  (p.unitCost!=null&&(!Number.isFinite(p.unitCost)||p.unitCost<0||p.unitCost>=1e9)))throw Error('Invalid inventory');
 return {market:p.market,symbol:p.symbol,quantity:p.quantity,unitCost:p.unitCost??null};
}

const datePattern=/^\d{4}-\d\d-\d\d$/;
export function deskSnapshot(source){
 const {today,asOf,fetched,history,watchlist,coverage,events}=source;
 if(!datePattern.test(today)||!Number.isFinite(Date.parse(fetched))||
    ![history,source.days,source.positions,source.batches,watchlist,coverage,events].every(Array.isArray))throw Error('Invalid member data');
 const positions=source.positions.map(checkedPosition);
 const inventory={[today]:positions};
 for(const lot of history){
  if(!datePattern.test(lot.day)||lot.day>=today||lot.market!=='US')throw Error('Invalid journal day');
  (inventory[lot.day]??=[]).push(checkedPosition(lot));
 }
 const batches=source.batches.map(v=>mapDay(v));
 if(batches.some((b,i)=>!datePattern.test(b.day)||b.day>today||i>0&&b.day>=batches[i-1].day))throw Error('Unexpected valuation days');
 // The date of a missing edition must not be reported as a day with zero published reports.
 const days=source.days.map(({day,captured,reports,assigned,complete,awaiting})=>({day,captured,reports,assigned,complete,awaiting}));
 if(!days.length||days[0].day!==today)days.unshift({day:today,captured:null,reports:0,assigned:0,complete:0,awaiting:0});
 const filings=events.filter(e=>e.symbols?.length&&e.symbols.every(s=>watchlist.includes(s))&&typeof e.title==='string'&&typeof e.seen==='string');
 return {days,asOf,events:filings,watchlist,coverage,
  research:{batches,positions,inventory,syncedAt:fetched,usJournalOnly:true,inventoryDay:today}};
}
