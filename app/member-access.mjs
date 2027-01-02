import {PLANS} from './membership.mjs';
// A transport failure must never become a Free entitlement.
export async function readMemberAccess(response, now=Date.now()) {
 if(response.status===401||response.status===403)return {status:'guest',access:null};
 if(!response.ok)throw Error('Membership unavailable');
 const data=await response.json();
 if(!data||!Object.hasOwn(PLANS,data.plan)||data.billingEnabled!==false)throw Error('Invalid membership response');
 if(data.plan!=='free'&&(!Number.isFinite(Date.parse(data.periodEnd))||Date.parse(data.periodEnd)<=now)){
  const error=Error('Membership needs refresh');
  if(Number.isFinite(Date.parse(data.periodEnd)))error.name='ExpiredMembership';
  throw error;
 }
 return {status:'ready',access:{...data,limits:PLANS[data.plan]}};
}
export const WORKSPACE_VIEWS=['positions','discount','dashboard','daily-action','watchlist','portfolio','portfolio-history','account','analysis','powerball','megamillions','equities','news','sports','planner','records','lab','admin'];
export function memberDeskRoute(view,locale,search){
 if(locale!=='zh-hant'||!['dashboard','daily-action','watchlist','positions','discount'].includes(view))return false;
 // Existing reports, journal views and screening links must still reach the original workspace.
 const params=new URLSearchParams(search);
 return !['classic','valueScreen','portfolioView','portfolioData','actionSymbol','actionMarket','holdingReview','editionSection','historyKind','historyMonth','reviewSection','reviewDay','reportType','reportId','reportFrom','saved','symbol','market'].some(key=>params.has(key));
}
export const AUTH_VIEWS=['login','signup','reset'];
export const workspaceDestination=(hash,fallback='dashboard')=>WORKSPACE_VIEWS.includes(hash)?hash:fallback;
export const isWorkspaceHash=hash=>[...WORKSPACE_VIEWS,...AUTH_VIEWS].includes(hash.replace(/^#/,''));
