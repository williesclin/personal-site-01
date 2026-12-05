import { memberEditionHref } from './member-edition-links.mjs';
import { validPortfolioDate } from './portfolio.mjs';
import { workspaceHref } from './workspace-locale.mjs';

const validReportId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9-]{0,95}$/.test(id);

export function readMemberReportRoute(search) {
 const id = new URLSearchParams(search).get('reportId');
 return validReportId(id) ? id : null;
}

export function memberReportHref(locale, day, id, origin, search = '') {
 const list = memberEditionHref(locale, 'reports', day, search);
 if (!validPortfolioDate(day) || !validReportId(id)) return list;
 const url = new URL(list, 'https://quantpathlabs.com');
 url.searchParams.set('reportId', id);
 if (origin === 'summary' || origin === 'daily') url.searchParams.set('reportFrom', origin);
 return url.pathname + url.search + url.hash;
}

export function memberReportReturnHref(locale, day, today, search = '') {
 const from = new URLSearchParams(search).get('reportFrom');
 if (day === today && from === 'summary') return workspaceHref(locale, 'dashboard');
 return memberEditionHref(locale, 'reports', day === today && from === 'daily' ? undefined : day, search);
}

export function memberReportResumeParams(search, today) {
 const current = new URLSearchParams(search);
 const id = readMemberReportRoute(search);
 const day = current.get('editionDay');
 if (!id || !validPortfolioDate(day,today) || current.get('editionSection') !== 'reports') return;
 const href = memberReportHref('en',day,id,current.get('reportFrom'),search);
 return new URL(href,'https://quantpathlabs.com').searchParams;
}
