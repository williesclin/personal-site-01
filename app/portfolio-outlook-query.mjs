import {validPortfolioDate} from './portfolio.mjs';

/** @typedef {'today' | 'ten' | 'month'} OutlookHorizon */
/** @typedef {'mine' | 'all' | 'US' | 'TW'} OutlookScope */
/** @typedef {{horizon: OutlookHorizon, scope: OutlookScope, archiveDate:string, archiveOpen:boolean}} OutlookSelection */

/** @returns {OutlookSelection} */
export function readOutlookSelection(search = '') {
 const params = new URLSearchParams(search);
 const horizon = params.get('outlook');
 const scope = params.get('outlookScope');
 const date = params.get('outlookDate') ?? '';
 const archiveDate = validPortfolioDate(date,'9999-12-31') ? date : '';
 const archive = params.get('outlookArchive');
 return {
  horizon: horizon === 'ten' || horizon === 'month' ? horizon : 'today',
  scope: scope === 'all' || scope === 'US' || scope === 'TW' ? scope : 'mine',
  archiveDate,
  archiveOpen: archive === '1' || Boolean(archiveDate && archive !== '0'),
 };
}

/**
 * @param {{pathname: string, search: string, hash: string}} location
 * @param {OutlookSelection} selection
 */
export function outlookSelectionHref(location, {horizon, scope, archiveDate, archiveOpen}) {
 const params = new URLSearchParams(location.search);
 if (horizon === 'today') params.delete('outlook');
 else params.set('outlook', horizon);
 if (scope === 'mine') params.delete('outlookScope');
 else params.set('outlookScope', scope);
 if (archiveDate) params.set('outlookDate', archiveDate);
 else params.delete('outlookDate');
 if (archiveOpen !== Boolean(archiveDate)) params.set('outlookArchive', archiveOpen ? '1' : '0');
 else params.delete('outlookArchive');
 const search = params.toString();
 return location.pathname + (search ? `?${search}` : '') + location.hash;
}
