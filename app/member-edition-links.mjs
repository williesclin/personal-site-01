import {portfolioDate, validPortfolioDate} from './portfolio.mjs';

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

/** @param {string} locale @param {EditionSection} section @param {string} [historyDay] */
export function memberEditionHref(locale,section,historyDay) {
 const params = new URLSearchParams({editionSection:section});
 if(historyDay)params.set('editionDay',historyDay);
 return `/${locale}/?${params}#${historyDay?'portfolio-history':'daily-action'}`;
}

export const historyKinds = /** @type {const} */ (['all','research','snapshots','decisions','trades']);
/** @typedef {typeof historyKinds[number]} HistoryKind */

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
/** @param {string} locale @param {Listing} listing */
export function memberHoldingReviewHref(locale,{market,symbol}) {
 const params=new URLSearchParams({actionMarket:market,actionSymbol:symbol,holdingReview:'1'});
 return `/${locale}/?${params}#daily-action`;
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
