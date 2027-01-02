export const reportTopics = ['ai','semiconductors','biotech','crypto'];
export const reportFormats = ['flash','brief','deep'];
export const reportFocuses = ['stock','etf','market'];
export const reportMarkets = ['US','JP','KR','TW','EU','GLOBAL'];

export function isCalendarDate(value) {
 if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const date = new Date(value+'T00:00:00Z');
 return Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10) === value;
}

export function readResearchReportFilters(search = '') {
 const query = new URLSearchParams(search);
 const selected = (name, options) => {
  const value = query.get(name) ?? '';
  return options.includes(value) ? value : '';
 };
 const date = query.get('day') ?? '';
 const symbol = (query.get('symbol') ?? '').trim().toUpperCase();
 const page = query.get('page') ?? '';
 return {
  topic:selected('topic',[...reportTopics,'valuation']),
  format:selected('format',reportFormats),
  focus:selected('focus',reportFocuses),
  market:selected('market',reportMarkets),
  day:isCalendarDate(date) ? date : '',
  symbol:/^[0-9A-Z.\-]{1,16}$/.test(symbol) ? symbol : '',
  page:/^[1-9][0-9]{0,4}$/.test(page) ? Number(page) : 1,
 };
}

export function researchReportQuery(filters, {withPage = true} = {}) {
 const params = new URLSearchParams();
 for (const key of ['topic','format','focus','market','day','symbol']) if (filters[key]) params.set(key,filters[key]);
 if (withPage && filters.page > 1) params.set('page',String(filters.page));
 return params.size ? '?'+params.toString() : '';
}
