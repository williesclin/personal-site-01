import {portfolioDate, validPortfolioDate} from './portfolio.mjs';
import {workspaceHref} from './workspace-locale.mjs';

export const editionSections = /** @type {const} */ (['holdings','completed','reports','pending']);
/** @typedef {typeof editionSections[number]} EditionSection */

/** @param {string} search @param {string} today @param {'summary'|'daily'|'history'} mode */
export function readMemberEditionRoute(search,today,mode) {
 const params = new URLSearchParams(search);
 const value = params.get('editionSection');
 const date = params.get('editionDay');
 const section = mode!=='summary' ? editionSections.find(section=>section===value) ?? null : null;
 const day = mode==='history'&&date&&validPortfolioDate(date,today)?date:'';
 return {section,day};
}

/** @param {string} locale @param {EditionSection} section @param {string} [historyDay] @param {string} [search] */
export function memberEditionHref(locale,section,historyDay,search) {
 if(historyDay)return memberHistoryHref(locale,search,historyDay,section);
 const params=new URLSearchParams({editionSection:section});
 const reportType=reportTypeQuery(section,new URLSearchParams(search));
 if(reportType) params.set('reportType',reportType);
 return workspaceHref(locale,'daily-action',params);
}

export const historyKinds = /** @type {const} */ (['all','research','snapshots','decisions','trades']);
/** @typedef {typeof historyKinds[number]} HistoryKind */

/** @param {EditionSection|undefined} section @param {URLSearchParams} current */
function reportTypeQuery(section,current) {
 const type=current.get('reportType');
 return section==='reports'&&type&&['stock','fund','market'].includes(type)?type:null;
}

/** @param {string} locale @param {string} [search] @param {string} [day] @param {EditionSection} [section] */
export function memberHistoryHref(locale,search='',day='',section) {
 const current=new URLSearchParams(search);
 const params=historyFilters(current);
 if(day) params.set('editionDay',day);
 if(section) params.set('editionSection',section);
 const reportType=reportTypeQuery(section,current);
 if(reportType) params.set('reportType',reportType);
 return workspaceHref(locale,'portfolio-history',params);
}

/** @param {URLSearchParams} current */
function historyFilters(current) {
 const params=new URLSearchParams();
 const month=current.get('historyMonth');
 const kind=historyKinds.find(value=>value===current.get('historyKind'));
 if(month&&/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) params.set('historyMonth',month);
 if(kind&&kind!=='all') params.set('historyKind',kind);
 return params;
}

/** @param {string} search @param {string} today */
export function readMemberHistoryRoute(search,today) {
 const params=new URLSearchParams(search);
 const route=readMemberEditionRoute(search,today,'history');
 const month=params.get('historyMonth');
 const kind=historyKinds.find(value=>value===params.get('historyKind'))??'all';
 return {...route,month:month&&/^\d{4}-\d{2}$/.test(month)&&validPortfolioDate(`${month}-01`,today)
  ?month:(route.day||today).slice(0,7),kind};
}

/** @typedef {{market:string, symbol:string}} Listing */
const reviewSections = /** @type {const} */ (['holdings','completed','pending']);

/** @param {string} locale @param {Listing} listing @param {{search?:string,returnSection?:EditionSection|null,returnDay?:string}} [origin] */
export function memberHoldingReviewHref(locale,{market,symbol},{search='',returnSection,returnDay}={}) {
 const params=new URLSearchParams({actionMarket:market,actionSymbol:symbol,holdingReview:'1'});
 const current=new URLSearchParams(search);
 const section = returnSection ?? current.get('reviewSection');
 const day = returnDay ?? current.get('reviewDay');
 const returnTo = reviewSections.find(value=>value===section);
 if(returnTo&&returnTo!=='pending') params.set('reviewSection',returnTo);
 if(day&&validPortfolioDate(day)) {
  params.set('reviewDay',day);
  historyFilters(current).forEach((value,key)=>params.set(key,value));
 }
 return workspaceHref(locale,'daily-action',params);
}

/** @param {string} locale @param {string} [search] */
export function memberReviewReturnHref(locale,search='') {
 const query=new URLSearchParams(search);
 const value=query.get('reviewSection');
 const day=query.get('reviewDay');
 return memberEditionHref(locale,reviewSections.find(section=>section===value)??'pending',
  day&&validPortfolioDate(day)?day:undefined,search);
}

/** @template {Listing & {status:string}} Review @param {Review[]} reviews @param {Listing} current */
export function nextPendingHolding(reviews,current) {
 const index=reviews.findIndex(row=>row.market===current.market&&row.symbol===current.symbol);
 if(index<0) return undefined;
 const sequence=[...reviews.slice(index+1),...reviews.slice(0,index)];
 return sequence.find(row=>row.status==='pending');
}

/** @param {unknown} savedAt @param {string} today */
export function isSameDayReviewSave(savedAt,today) {
 const instant=typeof savedAt==='string'?Date.parse(savedAt):NaN;
 return Number.isFinite(instant)&&portfolioDate(new Date(instant))===today;
}
