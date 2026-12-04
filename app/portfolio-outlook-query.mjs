/** @typedef {'today' | 'ten' | 'month'} OutlookHorizon */
/** @typedef {'mine' | 'all' | 'US' | 'TW'} OutlookScope */
/** @typedef {{horizon: OutlookHorizon, scope: OutlookScope}} OutlookSelection */

/** @returns {OutlookSelection} */
export function readOutlookSelection(search = '') {
 const params = new URLSearchParams(search);
 const horizon = params.get('outlook');
 const scope = params.get('outlookScope');
 return {
  horizon: horizon === 'ten' || horizon === 'month' ? horizon : 'today',
  scope: scope === 'all' || scope === 'US' || scope === 'TW' ? scope : 'mine',
 };
}

/**
 * @param {{pathname: string, search: string, hash: string}} location
 * @param {OutlookSelection} selection
 */
export function outlookSelectionHref(location, {horizon, scope}) {
 const params = new URLSearchParams(location.search);
 if (horizon === 'today') params.delete('outlook');
 else params.set('outlook', horizon);
 if (scope === 'mine') params.delete('outlookScope');
 else params.set('outlookScope', scope);
 const search = params.toString();
 return location.pathname + (search ? `?${search}` : '') + location.hash;
}
