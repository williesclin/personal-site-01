import {publicRoute} from '../app/public-content.mjs';
import {calendarAnalyticsEvent,calendarInteractionName,calendarViewEvent} from '../app/calendar-analytics.mjs';
// Optional GA4 measurement. No Google request until explicit opt-in.
const routes = new Set(['home','dashboard','equities','news','analysis','planner','records']);
const publicAnchors = new Set([
  '#home', '#content', '#calendar', '#indicators', '#comparison', '#events', '#events-heading',
  '#asset-research', '#asset-updates', '#stock-articles', '#news-search', '#news-article-sources',
  '#official-company-updates', '#upcoming-market-events', '#tracked-stocks', '#market-home-news',
  '#event', '#mechanism', '#evidence', '#compare', '#save', '#lottery',
]);
const socialSources = new Set(['facebook','threads','linkedin','x','twitter','instagram','youtube']);
const referralHosts = new Set([
  'bing.com', 'www.bing.com', 'search.yahoo.com', 'duckduckgo.com', 'www.duckduckgo.com',
  'chatgpt.com', 'www.chatgpt.com', 'perplexity.ai', 'www.perplexity.ai',
  'facebook.com', 'www.facebook.com', 'm.facebook.com', 'l.facebook.com', 'lm.facebook.com',
  'threads.com', 'www.threads.com', 'threads.net', 'www.threads.net', 'l.threads.net',
  'linkedin.com', 'www.linkedin.com', 'x.com', 'www.x.com', 'twitter.com', 't.co',
  'instagram.com', 'www.instagram.com', 'youtube.com', 'www.youtube.com',
]);

export function safeView(hash = '', pathname = '/') {
  const page = publicRoute(pathname);
  if (!page) return null;
  const workspace = hash.startsWith('#') ? hash.slice(1) : '';
  if (workspace !== 'home' && routes.has(workspace)) return workspace;
  const eventAnchor = page.page === 'news' && /^#event-[a-z0-9-]{1,100}$/i.test(hash);
  const calendarAnchor = page.page === 'macro' && (hash === '#issuer-calendar' ||
    /^#(?:market-event|distribution)-[a-z0-9][a-z0-9-]{0,119}$/i.test(hash));
  const assetAnchor = page.page.startsWith('assets/') && /^#asset-(?:calendar|dividends)$/.test(hash);
  const articleAnchor = /^news\/(?!articles$)/.test(page.page) && hash === '#article-calendar';
  if (hash && !publicAnchors.has(hash) && !eventAnchor && !calendarAnchor && !assetAnchor && !articleAnchor) return null;
  if (pathname === '/') return 'home';
  const name = page.page.startsWith('assets/') ? 'asset-profile' : page.page || 'home';
  return `public/${page.locale}/${name}`;
}

export function safeAttribution(search, referrer) {
  const entry = new URLSearchParams(search);
  const source = entry.get('utm_source');
  const medium = entry.get('utm_medium');
  const name = entry.get('utm_campaign');
  const campaign = new URLSearchParams();
  if ((medium === 'social' && socialSources.has(source)) || (medium === 'email' && source === 'newsletter')) {
    if (/^qpl-daily-20\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/.test(name || '')) {
      campaign.set('utm_source', source);
      campaign.set('utm_medium', medium);
      campaign.set('utm_campaign', name);
    }
  }
  let pageReferrer = '';
  try {
    const url = new URL(referrer);
    const searchHost = /^(www\.)?google\.(com|com\.tw|co\.uk|ca|com\.au|co\.jp|de|fr|com\.hk)$/;
    if (url.protocol === 'https:' && !url.port && (referralHosts.has(url.hostname) || searchHost.test(url.hostname))) {
      pageReferrer = url.origin + '/';
    }
  } catch {}
  return {campaign: campaign.toString(), pageReferrer};
}

export function installAnalytics(id) {
  if (!/^G-[A-Z0-9]+$/.test(id || '') || !['quantpathlabs.com','www.quantpathlabs.com'].includes(location.hostname)) return;
  const key = 'qpl-analytics-consent-v1';
  const entry = safeAttribution(location.search, document.referrer);
  let consent = false, loaded = false, firstView = true, previous = null, pageFields = null;
  try { consent = localStorage.getItem(key) === 'yes'; } catch {}
  window.dataLayer = window.dataLayer || [];
  function tag() { window.dataLayer.push(arguments); }
  function publicEvent(name, fields = {}) {
    const route = safeView(location.hash, location.pathname);
    if (!consent || !route?.startsWith('public/') || route !== previous || !pageFields) return;
    tag('event', name, {...pageFields, site_locale:route.split('/')[1], ...fields});
  }
  const personalCalendar = () => new URLSearchParams(location.search).get('scope') === 'mine';
  function view() {
    const route = safeView(location.hash, location.pathname);
    if (!consent || !route || route === previous) return;
    previous = route;
    const campaign = firstView ? entry.campaign : '';
    pageFields = {
      page_location:location.origin+'/analytics-view/'+route+(campaign ? '?'+campaign : ''),
      page_title:'QuantPath '+route,
      page_referrer:firstView ? entry.pageReferrer : '',
    };
    firstView = false;
    tag('config', id, {...pageFields, send_page_view:false, allow_google_signals:false, allow_ad_personalization_signals:false});
    tag('event','page_view',pageFields);
    if (!route.startsWith('public/')) return;
    const page = publicRoute(location.pathname).page;
    const requestedSearch = Boolean(new URLSearchParams(location.search).get('q')?.trim());
    if (requestedSearch && ['search','news','news/articles'].includes(page)) {
      publicEvent('qpl_search', {search_scope:page === 'search' ? 'site' : 'news'});
    }
    if (/^news\/(?!articles$)/.test(page)) publicEvent('qpl_article_view');
    if (page.startsWith('assets/')) publicEvent('qpl_asset_view');
    if (page === 'macro' && !personalCalendar()) publicEvent(calendarViewEvent, {calendar_surface:'calendar'});
  }
  function start() {
    if (!consent || !safeView(location.hash, location.pathname)) return;
    if (!loaded) {
      loaded = true;
      tag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      tag('js',new Date());
      const script=document.createElement('script');script.async=true;
      script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);
      document.head.appendChild(script);
    }
    view();
  }
  const button=document.createElement('button');button.type='button';button.textContent='Analytics preferences / 分析偏好';
  button.style.cssText='position:fixed;bottom:max(12px,env(safe-area-inset-bottom));right:12px;z-index:1000;max-width:calc(100vw - 24px);min-height:44px;padding:10px 14px;background:white;color:#173b36;border:1px solid #d1dcde;border-radius:10px;font:inherit;font-size:12px;box-shadow:0 2px 12px #102d3214';
  const dialog=document.createElement('dialog');
  dialog.ariaLabel='Analytics preferences / 分析偏好';
  // Explicitly restore dialog layout because the CSS reset removes native margins and padding.
  dialog.style.cssText='position:fixed;inset:0;margin:auto;box-sizing:border-box;width:calc(100% - 32px);max-width:480px;max-height:calc(100dvh - 32px);overflow:auto;padding:clamp(20px,5vw,32px);border:1px solid #dce4e6;border-radius:18px;background:#fff;color:#173b36;box-shadow:0 24px 80px #102d3238;font:inherit;text-align:left';
  const title=document.createElement('h2');title.textContent='Analytics preferences';
  title.style.cssText='margin:0 0 4px;font-size:22px;font-weight:650;line-height:1.35;letter-spacing:-.4px';
  const subtitle=document.createElement('p');subtitle.textContent='網站分析偏好';
  subtitle.style.cssText='margin:0 0 20px;font-size:15px;color:#65747c';
  const message=document.createElement('p');message.textContent='Optional Google Analytics helps us measure how visitors find the site and use public pages, including search, articles, calendars, and follows. Search terms, account details and financial records are excluded. You can decline or withdraw and keep using the site.\n\n您可選擇同意 Google Analytics，協助我們了解進站來源及公開搜尋、文章、行事曆和追蹤功能的使用情況。分析不傳送搜尋字詞、帳號資料或個人財務紀錄。拒絕或撤回後仍可繼續使用網站。';
  message.style.cssText='margin:0 0 20px;font-size:14px;line-height:1.75;color:#50646b;white-space:pre-line;overflow-wrap:anywhere';
  dialog.append(title,subtitle,message);
  function syncConsent(value) {
    consent=value;
    window['ga-disable-'+id]=!value || !safeView(location.hash, location.pathname);
    if (value) start();
    else if (loaded) {
      tag('consent','update',{analytics_storage:'denied'});
      location.reload();
    }
  }
  function choose(value) {
    try{localStorage.setItem(key,value?'yes':'no');}catch{}
    dialog.close();
    syncConsent(value);
  }
  for(const [label,value] of [['Allow / 同意',true],['Decline or withdraw / 拒絕或撤回',false]]) {
    const b=document.createElement('button');b.type='button';b.textContent=label;
    b.style.cssText='display:flex;align-items:center;justify-content:center;width:100%;min-height:48px;margin-top:10px;padding:12px 16px;border:1px solid #b8cbc4;border-radius:9px;background:#f4f8f6;color:#173b36;font:inherit;font-size:14px;font-weight:600;line-height:1.5;white-space:normal;cursor:pointer';
    b.onclick=()=>choose(value);dialog.append(b);
  }
  button.onclick=()=>dialog.showModal();document.body.append(button,dialog);
  function locationChanged() {
    if(!safeView(location.hash, location.pathname)) {window['ga-disable-'+id]=true;previous=null;return;}
    window['ga-disable-'+id]=!consent;start();
  }
  window.addEventListener('hashchange',locationChanged);
  window.addEventListener('popstate',locationChanged);
  window.addEventListener('qpl-search-change',locationChanged);
  window.addEventListener('storage',event=>{
    if (event.key === key || event.key === null) syncConsent(event.newValue === 'yes');
  });
  window.addEventListener('qpl-analytics-news-search',()=>publicEvent('qpl_search', {search_scope:'news'}));
  window.addEventListener('qpl-analytics-follow-succeeded',()=>publicEvent('qpl_follow_success'));
  window.addEventListener(calendarInteractionName,event=>{
    if (personalCalendar()) return;
    const interaction=calendarAnalyticsEvent(event.detail);
    if (interaction) publicEvent(interaction.name,interaction.fields);
  });
  // Auth/recovery/admin routes are not measured.
  if(safeView(location.hash, location.pathname)) start();
  // Browsing never requires a consent decision. Open preferences only on request.
}
