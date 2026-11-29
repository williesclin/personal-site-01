'use client';

import {useRef, useState} from 'react';
import {buildDailyPortfolioReview} from './portfolio-evidence.mjs';
import {portfolioKey} from './portfolio.mjs';
import {PortfolioEvidencePanel} from './portfolio-evidence-panel';
import {PortfolioDailyJournal} from './portfolio-daily-journal';
import {PortfolioMarketInputs} from './portfolio-market-inputs';
import {PortfolioOpenAIConnection, type PortfolioAIAvailability} from './portfolio-openai-connection';
import {LockedPortfolioResearch, PortfolioFeedback, usePortfolio, type PositionData} from './portfolio-workspace';

const filters = {
 all: ['All holdings', '全部持倉'],
 threshold: ['Threshold reached', '觸及門檻'],
 filing: ['Recent filings', '近期申報'],
 data: ['Missing data', '待補資料']
} as const;
type Filter = keyof typeof filters;
type Action = ReturnType<typeof buildDailyPortfolioReview>['actions'][number];
type Go = (view: 'portfolio') => void;
const pageSize = 8;
const words = (locale: string) => (en: string, zh: string) => locale === 'zh-hant' ? zh : en;

function actionLabel(action: Action, locale: string) {
 const t = words(locale);
 if (action.state === 'buy-threshold') return t('Review add threshold', '檢視加碼門檻');
 if (action.state === 'sell-threshold') return t('Review reduce threshold', '檢視減碼門檻');
 if (action.filing) return action.earnings ? t('Read the newer earnings filing', '先看較新的財報公告') : t('Review recent filing', '查閱近期申報');
 if (action.needsPrice) return t('Update reference price', '補上近期參考價');
 if (action.needsRule) return t('Set a price threshold', '設定價格門檻');
 return t('Continue monitoring', '持續觀察');
}

export function DailyPortfolioBoard({locale, data, go, onConnectionChange, initialSelection = ''}: {locale: string; data: PositionData; go: Go; onConnectionChange: (ai: PortfolioAIAvailability) => void; initialSelection?: string}) {
 const t = words(locale);
 const {actions, checked, triggered, needsPrice, needsRule} = buildDailyPortfolioReview(data.positions, data.evidence, data.today);
 const [filter, setFilter] = useState<Filter>('all');
 const [expanded, setExpanded] = useState(false);
 const [selection, setSelection] = useState(initialSelection);
 const heading = useRef<HTMLHeadingElement>(null);
 const groups = {
  all: actions,
  threshold: actions.filter(row => row.priority === 'threshold'),
  filing: actions.filter(row => row.filing),
  data: actions.filter(row => row.needsPrice || row.needsRule)
 };
 const visible = groups[filter];
 const number = new Intl.NumberFormat(locale === 'zh-hant' ? 'zh-TW' : 'en-US', {maximumFractionDigits: 6});
 const money = (currency: string, value: number) => `${currency} ${number.format(value)}`;

 function openResearch(row: Action) {
  setSelection(portfolioKey(row.position));
  heading.current?.focus({preventScroll: true});
  heading.current?.scrollIntoView({block: 'start'});
 }

 if (!actions.length) return <section className="panel panel-body">
  <h2>{t('Add holdings to build your daily list', '新增持倉，建立每日清單')}</h2>
  <button className="btn primary" onClick={() => go('portfolio')}>{t('Import holdings', '匯入持倉')} →</button>
  <PortfolioOpenAIConnection locale={locale} ai={data.ai} onChange={onConnectionChange}/>
 </section>;

 return <>
  <dl className="portfolio-metrics portfolio-daily-metrics">
   <div><dt>{t('Price checks completed', '已完成門檻檢查')}</dt><dd>{checked} / {actions.length}</dd></div>
   <div><dt>{t('Thresholds reached', '觸及門檻')}</dt><dd>{checked ? triggered : '—'}</dd></div>
   <div><dt>{t('Prices to update', '待補或更新價格')}</dt><dd>{needsPrice}</dd></div>
   <div><dt>{t('No threshold set', '待設定門檻')}</dt><dd>{needsRule}</dd></div>
  </dl>
  <div className="portfolio-daily-layout">
   <section className="panel panel-body portfolio-daily-queue" aria-labelledby="portfolio-daily-queue">
    <h2 id="portfolio-daily-queue">{t('What to check today', '今天先查什麼')}</h2>
    <p className="portfolio-muted">{checked
     ? t('Threshold hits and recent filings appear first.', '優先列出觸及門檻與近期有申報的持倉。')
     : t('Price checks are pending. You can read the available filings while the price inputs are pending.', '門檻尚待判斷。可先查閱已取得的申報。')}</p>
    <div className="actions portfolio-daily-filters" role="group" aria-label={t('Filter holdings', '篩選持倉')}>
     {(Object.keys(filters) as Filter[]).map(key => <button className="btn" type="button" key={key} aria-pressed={filter === key}
      onClick={() => {setFilter(key); setExpanded(false);}}>{t(...filters[key])} <small>{groups[key].length}</small></button>)}
    </div>
    {!visible.length ? <p className="portfolio-empty">{t('No holdings match this filter.', '沒有符合此篩選條件的持倉。')}</p> : <ul className="portfolio-daily-list">
     {(expanded ? visible : visible.slice(0, pageSize)).map(row => {
      const {position, filing} = row;
      const threshold = row.state === 'buy-threshold' ? position.buy_at_or_below : row.state === 'sell-threshold' ? position.sell_at_or_above : null;
      return <li key={portfolioKey(position)}>
       <div><strong>{position.symbol}</strong><small>{position.market} · {position.account}</small></div>
       <div>
        <strong>{actionLabel(row, locale)}</strong>
        {row.price !== null && !row.needsPrice && <small>{row.priceSource ? t('Closing price', '收盤價') : t('Entered price', '填寫的參考價')} {money(position.currency, row.price)} · {row.date}{threshold != null && ` · ${t('Threshold', '門檻')} ${money(position.currency, Number(threshold))}`}</small>}
        {filing && <small><a href={filing.url} target="_blank" rel="noreferrer">{filing.date} · SEC {filing.form} ↗</a></small>}
        {row.needsPrice && <small>{row.stale ? t('Price needs updating', '價格日期待更新') : t('Reference price missing', '缺參考價')}{row.needsRule && ` · ${t('No threshold', '未設定門檻')}`}</small>}
        {!row.needsPrice && row.needsRule && <small>{t('Add or reduce threshold missing', '待填加碼或減碼門檻')}</small>}
       </div>
       <button className="text-link" type="button" aria-label={t(`Review ${position.symbol}`, `查閱 ${position.symbol} 依據`)} aria-controls="portfolio-evidence" onClick={() => openResearch(row)}>{t('Review', '查依據')} →</button>
      </li>;
     })}
    </ul>}
    {visible.length > pageSize && <button className="text-link" type="button" onClick={() => setExpanded(!expanded)}>{expanded ? t('Show fewer', '收合清單') : t(`Show all ${visible.length} holdings`, `顯示全部 ${visible.length} 筆持倉`)}</button>}
    {needsPrice + needsRule > 0 && <p className="portfolio-price-note portfolio-muted">{t('Use the price and threshold controls above for U.S. holdings. Other holdings can be edited in Manage holdings.', '美股可從上方批次更新價格或設定門檻。其他市場請在「管理持倉」編輯。')}</p>}
   </section>
   <PortfolioEvidencePanel locale={locale} rows={actions} evidence={data.evidence} officialNews={data.officialNews} ai={data.ai}
    selection={selection} onSelect={setSelection} headingRef={heading} onConnectionChange={onConnectionChange} expandSources/>
  </div>
 </>;
}

export function PortfolioDailyActions({locale, member, go}: {locale: string; member: boolean; go: Go}) {
 const t = words(locale);
 const {data, setData, error, reload} = usePortfolio(member);
 const allowed = data && ['available', 'not-configured'].includes(data.ai.status);
 const currentResearch = useRef<HTMLDetailsElement>(null);
 const [researchFocus,setResearchFocus] = useState({selection:'', request:0});
 function openCurrentResearch(row: {account:string;symbol:string}) {
  const position = data?.positions.find(item => item.market === 'US' && item.account === row.account && item.symbol === row.symbol);
  setResearchFocus(previous => ({selection:position ? portfolioKey(position) : '',request:previous.request+1}));
  if (currentResearch.current) currentResearch.current.open = true;
  requestAnimationFrame(() => currentResearch.current?.querySelector('summary')?.scrollIntoView({block: 'start'}));
 }
 return <div className="portfolio-daily">
  <div className="page-heading">
   <div><h1>{t('My daily action', '我的每日行動')}</h1>{allowed && <p><time dateTime={data.today}>{data.today}</time> · {t('Taipei time', '台北時間')}</p>}</div>
   {allowed && <div className="actions"><button className="btn" onClick={reload}>{t('Refresh action list', '更新行動清單')}</button><button className="btn" onClick={() => go('portfolio')}>{t('Manage holdings', '管理持倉')} →</button></div>}
  </div>
  {!member ? <LockedPortfolioResearch locale={locale} daily/> : error || !data ? <PortfolioFeedback locale={locale} error={error} reload={reload}/>
   : !allowed ? <LockedPortfolioResearch locale={locale} daily/>
   : <>
    <PortfolioDailyJournal locale={locale} today={data.today} onResearch={openCurrentResearch}/>
    <PortfolioMarketInputs locale={locale} data={data} onSaved={setData}/>
    <details ref={currentResearch} className="panel panel-body portfolio-current-research">
     <summary>{t('Current holdings and single-ticker GPT research','即時持倉檢查與 GPT 單檔研究')}</summary>
     <DailyPortfolioBoard key={researchFocus.request} initialSelection={researchFocus.selection} locale={locale} data={data} go={go}
      onConnectionChange={ai => setData(current => current ? {...current, ai} : current)}/>
    </details>
   </>}
 </div>;
}
