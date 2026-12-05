import {useEffect, useMemo, useState} from 'react';
import {publishedNews} from './news-articles.mjs';
import {bilingualCandidateCounts, editorialDailyTarget, newsDeskArticles, newsDeskCandidates, readNewsDeskState} from './admin-news-desk-model.mjs';
import {newsReaderHref, readNewsReaderFilters} from './news-reader-state.mjs';
import {AdminResearchEditionImport} from './admin-research-edition-import';
import './admin-news-desk.css';

const repository = 'https://github.com/williesclin/personal-site-01';
const production = 'https://quantpathlabs.com';
const pageSize = 12;
const unknownState = readNewsDeskState(null);

type DeskState = ReturnType<typeof readNewsDeskState>;
type DeskArticle = (typeof publishedNews)[number];
type ListingChecks = DeskState['receipts']['rows'][number]['checks'];
type Lang = 'zh-hant' | 'en';
type Translate = (english: string, traditionalChinese: string) => string;

function timestampText(value: string | null, locale: Lang) {
  if (!value) return null;
  return new Intl.DateTimeFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-GB', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Taipei',
  }).format(new Date(value));
}

function Status({tone, children}: {tone: 'available' | 'attention'; children: string}) {
  return <span className={`desk-status ${tone}`}>{children}</span>;
}

function SourceSummary({state, t, locale}: {state: DeskState['source']; t: Translate; locale: Lang}) {
  const last = timestampText(state.checkedAt, locale);
  return <div className="desk-overview-card">
    <h3>{t('Official source checks', '官方來源查核')}</h3>
    <Status tone={state.status === 'ready' ? 'available' : 'attention'}>
      {state.status === 'ready' ? t('Available', '可查詢') :
        state.status === 'partial' ? t('Partial coverage', '部分來源可查') : t('Unavailable', '無法讀取')}
    </Status>
    {last && <p>{t('Last checked', '最近查核')} <time dateTime={state.checkedAt!}>{last}</time> · {t('Taipei', '台北')}</p>}
    {state.status === 'unavailable'
      ? <p>{t('Source results could not be verified.', '目前無法驗證來源結果。')}</p>
      : <dl>
        {state.sources !== null && <div><dt>{t('Source results', '來源結果')}</dt><dd>{state.sources}</dd></div>}
        {state.events !== null && <div><dt>{t('Official items', '官方公告')}</dt><dd>{state.events}</dd></div>}
      </dl>}
  </div>;
}

function CollectorSetup({setup, t}: {setup: NonNullable<DeskState['setup']>; t: Translate}) {
  const checks = [
    {label:t('Official announcements database writer', '公告資料庫寫入'), ready:setup.officialWriter},
    {label:t('Valuation database writer', '估值資料庫寫入'), ready:setup.valuationWriter},
    {label:t('Market data display and storage rights', '行情展示及儲存權'), ready:setup.displayPrices},
  ];
  return <section className="desk-block" aria-labelledby="desk-setup-heading">
    <h3 id="desk-setup-heading">{t('Collection prerequisites', '資料收集設定')}</h3>
    <p>{t('Use the source and publication receipts to check whether a run succeeded.', '請以下方的來源查核與發布回執確認每次執行結果。')}</p>
    <dl className="desk-receipt-metrics">{checks.map(({label,ready})=><div key={label}>
      <dt>{label}</dt><dd><Status tone={ready?'available':'attention'}>
        {ready?t('Configured','已設定'):t('Needs setup','待設定')}
      </Status></dd>
    </div>)}</dl>
  </section>;
}

function ReceiptListings({checks, locale, t}: {checks: (Omit<ListingChecks[number],'checkedAt'> & {scope?: string; successfulAt?: string|null; checkedAt:string|null})[]; locale: Lang; t: Translate}) {
  const [open, setOpen] = useState(false);
  if (!checks.length) return null;
  const labels = {
    'new-item': t('New official item', '有新公告'),
    'no-new-item': t('No new item found', '查無新公告'),
    'next-confirmed': t('Next release confirmed', '下一次發布已確認'),
    'source-failed': t('Source check failed', '來源查核失敗'),
    pending: t('Awaiting source check', '待來源查核'),
  };
  return <details className="desk-listing-checks" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{t(`View ${checks.length} listing results`, `查看 ${checks.length} 筆標的結果`)}</summary>
    {open && <ul>{checks.map(check => <li key={`${check.market}-${check.symbol}`}>
      <strong>{check.symbol} · {check.market}</strong>
      <Status tone={['pending','source-failed'].includes(check.status) ? 'attention' : 'available'}>
        {labels[check.status as keyof typeof labels]}
      </Status>
      {check.scope==='etf-ex-dividend-schedule' && <span>{t('TWSE ex-dividend schedule', '證交所除息預告')}</span>}
      {check.scope==='etf-official-disclosures' && <span>{t('ETF issuer disclosures and ex-dividend schedule', 'ETF 發行人公告及除息預告')}</span>}
      {check.checkedAt && <span>{t('Last checked','最近查核')} <time dateTime={check.checkedAt}>{timestampText(check.checkedAt, locale)}</time> · {t('Taipei', '台北')}</span>}
      {check.successfulAt && check.checkedAt!==check.successfulAt && <span>{t('Last successful check','最近成功查核')} <time dateTime={check.successfulAt}>{timestampText(check.successfulAt, locale)}</time> · {t('Taipei', '台北')}</span>}
    </li>)}</ul>}
  </details>;
}

function ReceiptTable({receipts, locale, t}: {receipts: DeskState['receipts']; locale: Lang; t: Translate}) {
  return <section className="desk-block" aria-labelledby="desk-receipts-heading">
    <div className="desk-block-heading">
      <div>
        <h3 id="desk-receipts-heading">{t('Daily editorial receipts', '每日採編回執')}</h3>
        <p>{t('Public stock and fund checks, drafts, and confirmed publications by editorial day.', '依採編日期查看公開股票與基金的查核、草稿及正式發布。')}</p>
      </div>
    </div>
    {receipts.status === 'unavailable' ? <p className="desk-empty">{t('The editorial receipt service is unavailable.', '目前無法讀取採編回執服務。')}</p>
      : receipts.rows.length === 0 ? <p className="desk-empty">{t('No daily receipt has been recorded.', '目前還沒有每日採編回執。')}</p>
      : <ul className="desk-receipts">{receipts.rows.map(row => <li key={row.day}>
        <div>
          <strong><time dateTime={row.day}>{row.day}</time></strong>
          <p>{t('Checked', '查核時間')} <time dateTime={row.checkedAt}>{timestampText(row.checkedAt, locale)}</time> · {t('Taipei', '台北')}</p>
        </div>
        {row.dailyCoverage&&<>
          <dl className="desk-receipt-metrics">
            <div><dt>{t('Listings checked automatically', '自動查核成功')}</dt><dd>{row.dailyCoverage.listingsChecked}/{row.dailyCoverage.listingsTotal}</dd></div>
            <div><dt>{t('Listings attempted', '已嘗試查核')}</dt><dd>{row.dailyCoverage.listingsAttempted}</dd></div>
            {row.dailyCoverage.listingsFullyAttempted!==null&&<div><dt>{t('Listings with all sources attempted', '已嘗試全部來源的標的')}</dt><dd>{row.dailyCoverage.listingsFullyAttempted}/{row.dailyCoverage.listingsTotal}</dd></div>}
            <div><dt>{t('Source failures', '來源失敗')}</dt><dd>{row.dailyCoverage.sourceFailures}</dd></div>
            <div><dt>{t('Awaiting checks', '等待查核')}</dt><dd>{row.dailyCoverage.pending}</dd></div>
          </dl>
          <ReceiptListings checks={row.dailyCoverage.checks} locale={locale} t={t}/>
        </>}
        {row.editorialRecorded&&<><dl className="desk-receipt-metrics">
          <div><dt>{t('Public listings checked', '已查核公開標的')}</dt><dd>{row.listingsChecked}/{row.listingsTotal}</dd></div>
          <div><dt>{t('Issuers and funds checked', '公司與基金')}</dt><dd>{row.checked}/{row.issuers}</dd></div>
          <div><dt>{t('Source failures', '來源失敗')}</dt><dd>{row.sourceFailures}</dd></div>
          <div><dt>{t('Drafts', '草稿')}</dt><dd>{row.drafts}</dd></div>
          <div><dt>{t('New live articles', '正式新文')}</dt><dd>{row.published}</dd></div>
          <div><dt>{t('Live revisions', '正式更新')}</dt><dd>{row.updates}</dd></div>
        </dl>
        <ReceiptListings checks={row.checks} locale={locale} t={t}/></>}
      </li>)}</ul>}
  </section>;
}

function EditorialQueue({state, locale, t}: {state: DeskState; locale: Lang; t: Translate}) {
  const {status, events, hasMore} = state.editorial;
  const candidates = newsDeskCandidates(events, publishedNews);
  const languages = bilingualCandidateCounts(candidates);
  const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Taipei'}).format(new Date());
  const receipt = state.receipts.rows.find(row => row.day === today);
  const verified = receipt?.editorialRecorded ? receipt.published + receipt.updates : null;

  return <section className="desk-block" aria-labelledby="desk-queue-heading">
    <div className="desk-block-heading">
      <h3 id="desk-queue-heading">{t('Research topics from official releases', '官方公告採編清單')}</h3>
      <p>{t('One recent official release per issuer or fund. Verify the original disclosure before writing either language.', '每家公司或基金顯示一筆近期公告。撰寫雙語文章前，先核對原始揭露。')}</p>
    </div>
    <p>{verified === null ? t('Today’s publication receipt is pending.', '今日發布回執待確認。') :
      t(`${verified} new or revised bilingual articles verified today.`, `今日有 ${verified} 篇正式發布或更新的雙語文章。`)}{' '}
      {t(`Daily editorial target: ${editorialDailyTarget} evidence-backed articles.`, `每日採編目標為 ${editorialDailyTarget} 篇有來源依據的文章。`)}</p>
    {status==='unavailable' ? <p className="desk-empty">{t('The official archive could not be checked.', '目前無法查核官方公告。')}</p> : <>
      <p>{t(`${candidates.length} candidate topics in the last 48 hours${status==='partial'?' from available sources':''}.`,
        `最近 48 小時${status==='partial'?'從可用來源':'內'}查得 ${candidates.length} 個備選題材。`)}</p>
      {candidates.length>0&&<p>{t(`Headlines in both languages: ${languages.ready} · Translation review pending: ${languages.pending}`,
        `雙語標題已備妥 ${languages.ready} 則 · 待譯文核對 ${languages.pending} 則`)}</p>}
      {candidates.length>0&&<ul className="desk-articles">{candidates.map(event=>{
        const lang = locale==='zh-hant' ? 'zh' : 'en';
        const other = lang==='zh' ? 'en' : 'zh';
        const pending = event.titleStatus[lang]==='pending';
        const title = pending&&event.titleStatus[other]!=='pending' ? event.titles[other] : event.titles[lang];
        const filters = readNewsReaderFilters(new URLSearchParams({q:event.symbols[0],group:'official'}).toString());
        return <li key={event.symbols.join(':')}>
          <div>
            <p className="desk-article-meta">{event.symbols.join(' · ')} · {event.source}</p>
            <h4>{title}</h4>
            {pending&&<p>{t('Translation review pending', '譯文待核對')}</p>}
            <p><time dateTime={event.publishedAt}>{timestampText(event.publishedAt,locale)}</time> · {t('Taipei','台北')}</p>
          </div>
          <div className="desk-preview-links">
            <a href={event.url} target="_blank" rel="noreferrer">{t('Original source', '查看原始來源')} ↗</a>
            <a href={newsReaderHref(locale,filters,'#official-company-updates')}>{t('Related releases', '同標的公告')} →</a>
          </div>
        </li>;
      })}</ul>}
      {hasMore&&<p><a href={newsReaderHref(locale,readNewsReaderFilters('?group=official'),'#official-company-updates')}>{t('Browse more source records','查閱更多來源紀錄')} →</a></p>}
    </>}
  </section>;
}

function ArticleList({publication, locale, t}: {publication: DeskState['publication']; locale: Lang; t: Translate}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const articles: DeskArticle[] = useMemo(
    () => newsDeskArticles(publishedNews, publication.articleSlugs, query, filter),
    [publication.articleSlugs, query, filter],
  );
  return <section className="desk-block" aria-labelledby="desk-articles-heading">
    <div className="desk-block-heading">
      <div>
        <h3 id="desk-articles-heading">{t('Bilingual article catalog', '雙語文章目錄')}</h3>
        <p>{t('Preview either language, then open the live page when the production check has passed.', '可預覽目前版本的兩種語言。通過正式站查核的文章另提供正式網址。')}</p>
      </div>
    </div>
    <div className="desk-controls">
      <label>{t('Find an article', '搜尋文章')}
        <input type="search" value={query} maxLength={100} placeholder={t('Ticker or title, e.g. NVDA', '代號或標題，如 NVDA')} onChange={event => {
          setQuery(event.target.value);
          setPage(1);
        }}/>
      </label>
      <label>{t('Production status', '正式站狀態')}
        <select value={filter} onChange={event => {
          setFilter(event.target.value);
          setPage(1);
        }}>
          <option value="all">{t('All articles', '全部文章')}</option>
          <option value="verified">{t('Verified live', '正式站已查核')}</option>
          <option value="unconfirmed">{t('Live status unverified', '正式站待查核')}</option>
        </select>
      </label>
    </div>
    <p className="desk-list-count" role="status">{t(`${articles.length} matching articles`, `${articles.length} 篇符合條件`)}</p>
    {articles.length > 0 ? <ul className="desk-articles">{articles.slice(0, page * pageSize).map(article => {
      const currentPath = `/${locale}/news/${article.id}/`;
      const verified = publication.articleSlugs.has(article.id);
      return <li key={article.id}>
        <div>
          <p className="desk-article-meta">{article.symbols?.join(' · ')} · {article.category === 'fund-research' ? t('ETF research', 'ETF 研究') : article.category === 'stock-research' ? t('Stock research', '個股研究') : t('Event analysis', '事件解讀')}</p>
          <h4>{article[locale].title}</h4>
          <p>{t('Catalog update', '目錄更新')} <time dateTime={article.updated}>{article.updated}</time> · {t(`${article.sources.length} sources`, `${article.sources.length} 個來源`)}</p>
        </div>
        <div className="desk-article-actions">
          <Status tone={verified ? 'available' : 'attention'}>{verified ? t('Verified live', '正式站已查核') : t('Live status unverified', '正式站待查核')}</Status>
          <div className="desk-preview-links">
            <a href={`/zh-hant/news/${article.id}/`} target="_blank" rel="noreferrer" aria-label={`繁中預覽 · ${article['zh-hant'].title}`}>繁中預覽 ↗</a>
            <a href={`/en/news/${article.id}/`} target="_blank" rel="noreferrer" aria-label={`Preview English · ${article.en.title}`}>English preview ↗</a>
            {verified && <a href={production + currentPath} target="_blank" rel="noreferrer">{t('Live page', '正式頁')} ↗</a>}
          </div>
        </div>
      </li>;
    })}</ul> : <p className="desk-empty">{t('No articles match. Try a ticker, or change the publication filter.', '找不到符合的文章。可改用股票代號，或調整發布篩選。')}</p>}
    {page * pageSize < articles.length && <button className="btn" type="button" onClick={() => setPage(current => current + 1)}>
      {t('Show more articles', '顯示更多文章')}
    </button>}
  </section>;
}

export function AdminNewsDesk({locale: inputLocale, live}: {locale: string; live: boolean}) {
  const locale: Lang = inputLocale === 'zh-hant' ? 'zh-hant' : 'en';
  const t: Translate = (en, zh) => locale === 'zh-hant' ? zh : en;
  const [state, setState] = useState<DeskState>(unknownState);
  const [load, setLoad] = useState<'loading' | 'ready' | 'unavailable'>(live ? 'loading' : 'unavailable');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    setLoad('loading');
    fetch('/api/admin-news-desk', {signal: controller.signal, credentials: 'same-origin', cache: 'no-store'})
      .then(async response => {
        if (!response.ok) throw new Error('Editorial service unavailable');
        return response.json();
      })
      .then(payload => {
        if (!controller.signal.aborted) {
          setState(readNewsDeskState(payload));
          setLoad('ready');
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState(unknownState);
          setLoad('unavailable');
        }
      });
    return () => controller.abort();
  }, [live, attempt]);

  const publication = state.publication;
  const confirmedInCatalog = publishedNews.filter(article => publication.articleSlugs.has(article.id)).length;
  return <div className="admin-news-desk">
    <div className="desk-top">
      <div>
        <h2>{t('Newsroom', '新聞採編')}</h2>
        <p>{t('Check official sources, review bilingual articles and follow publication in GitHub.', '核對官方來源、預覽雙語文章，並在 GitHub 管理發布與更正。')}</p>
      </div>
      {live && <button className="btn" type="button" onClick={() => setAttempt(current => current + 1)} disabled={load === 'loading'}>
        {t('Refresh checks', '重新整理查核')}
      </button>}
    </div>
    {load === 'loading' && <p className="desk-message" role="status">{t('Loading the latest checks and receipts…', '正在讀取最近的查核與回執…')}</p>}
    {load !== 'loading' && !live && <p className="desk-message" role="status">{t('The preview shows the bundled article catalog. Recorded checks and receipts require an administrator session.', '預覽可查看本版文章目錄。讀取查核與回執需要管理員登入。')}</p>}
    {load === 'unavailable' && live && <p className="desk-message" role="status">{t('Current checks could not be loaded. Catalog previews are available below.', '目前無法載入查核資料，仍可使用下方的本版文章預覽。')}</p>}
    {load !== 'loading' && <div className="desk-overview">
      <div className="desk-overview-card">
        <h3>{t('Articles in this version', '本版文章')}</h3>
        <strong className="desk-overview-count">{publishedNews.length}</strong>
        <p>{t('English and Traditional Chinese pairs', '繁中／英文配對')}</p>
      </div>
      <div className="desk-overview-card">
        <h3>{t('Production verification', '正式站發布查核')}</h3>
        {publication.status === 'verified'
          ? <>
            <strong className="desk-overview-count">{confirmedInCatalog}</strong>
            <p>{t('Current catalog articles verified on the live site', '本版目錄中已在正式站查核的文章')}</p>
            <p><time dateTime={publication.checkedAt!}>{timestampText(publication.checkedAt, locale)}</time> · {t('Taipei', '台北')}</p>
            {publication.revision && <a href={`${repository}/commit/${publication.revision}`} target="_blank" rel="noreferrer">{t('View verified revision', '查看已查核版本')} ↗</a>}
          </>
          : <p><Status tone="attention">{t('Awaiting verification', '待查核')}</Status></p>}
      </div>
      <SourceSummary state={state.source} t={t} locale={locale}/>
    </div>}
    {live && load === 'ready' && state.setup && <CollectorSetup setup={state.setup} t={t}/>}
    {live && load === 'ready' && <AdminResearchEditionImport locale={locale}/>}
    {live && load !== 'loading' && <EditorialQueue state={state} locale={locale} t={t}/>}
    {load !== 'loading' && <ReceiptTable receipts={state.receipts} locale={locale} t={t}/>}
    <ArticleList publication={publication} locale={locale} t={t}/>
    <section className="desk-block" aria-labelledby="desk-publish-heading">
      <div className="desk-block-heading"><div>
        <h3 id="desk-publish-heading">{t('Publication and corrections', '發布與更正')}</h3>
        <p>{t('Use the article’s existing URL to preserve links when correcting facts. Update both language versions and document the reason in the publication change.', '更正事實時保留原文章網址，同步更新兩種語言，並在發布變更中記下原因。')}</p>
      </div></div>
      <div className="desk-preview-links">
        <a href={`${repository}/pulls`} target="_blank" rel="noreferrer">{t('Open GitHub publication changes', '開啟 GitHub 發布變更')} ↗</a>
        <a href={`${repository}/commits/main/app/news-articles.mjs`} target="_blank" rel="noreferrer">{t('Open catalog history', '查閱目錄異動紀錄')} ↗</a>
      </div>
    </section>
  </div>;
}
