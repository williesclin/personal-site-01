export const calendarInteractionName = 'qpl-analytics-calendar-interaction';
export const calendarViewEvent = 'qpl_calendar_view';

const interactionNames = {
 open: 'qpl_calendar_open',
 filter: 'qpl_calendar_filter',
 source: 'qpl_calendar_official_source',
 asset: 'qpl_calendar_asset',
};
export const calendarEventNames = [calendarViewEvent, ...Object.values(interactionNames)];

const surfaces = new Set(['home', 'calendar', 'asset']);
const markets = new Set(['ALL', 'US', 'JP', 'KR', 'TW']);
const types = new Set([
 'all', 'schedule', 'macro', 'policy', 'earnings', 'issuer',
 'dividend', 'ex-dividend', 'payment', 'holiday',
]);
const ranges = new Set([1, 10, 30]);
const filterFields = new Set(['market', 'type', 'range', 'zone']);

export function calendarAnalyticsEvent(detail) {
 if (!detail || typeof detail.action !== 'string' || !Object.hasOwn(interactionNames, detail.action) ||
     !surfaces.has(detail.surface)) return null;
 if (detail.action === 'filter' && !filterFields.has(detail.field)) return null;
 const fields = {calendar_surface:detail.surface};
 if (markets.has(detail.market)) fields.calendar_market = detail.market;
 if (types.has(detail.type)) fields.calendar_type = detail.type;
 if (ranges.has(detail.range)) fields.calendar_range = detail.range;
 if (detail.action === 'filter') fields.calendar_filter = detail.field;
 return {name:interactionNames[detail.action], fields};
}

export function trackCalendar(action, detail) {
 if (typeof window === 'undefined') return;
 window.dispatchEvent(new CustomEvent(calendarInteractionName, {detail:{...detail,action}}));
}
