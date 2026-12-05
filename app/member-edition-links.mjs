import {validPortfolioDate} from './portfolio.mjs';

export const editionSections = /** @type {const} */ (['holdings','completed','reports']);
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
