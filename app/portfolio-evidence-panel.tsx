'use client';

import {useEffect, useRef, useState, type Ref} from 'react';
import {portfolioResearchDirection, portfolioResearchPrompt} from './portfolio-evidence.mjs';
import type {officialPortfolioNews, portfolioEvidence} from './portfolio-evidence.mjs';
import {portfolioKey,positionResearchLinks,reviewPortfolio} from './portfolio.mjs';
import {PortfolioOpenAIConnection, type PortfolioAIAvailability} from './portfolio-openai-connection';

type Evidence = ReturnType<typeof portfolioEvidence>[number];
type ReviewRow = ReturnType<typeof reviewPortfolio>[number];
type ModelText = {en: string; zh: string};
type ModelReview = {status: string; model?: string; reviewedAt?: string; stance?: string; summary?: ModelText; counterpoint?: ModelText; citations?: string[];
 listing?: string; findings?: string; risk?: string; asOf?: string; sources?: {url: string; title: string}[]; events?: {url: string; title: string; date: string}[]; count7?: number; count30?: number};
const directions: Record<string, [string, string]> = {
 'needs-evidence': ['Evidence needs review', '待補研究證據'],
 'needs-verified-price': ['Verified close needed', '待補合格收盤價'],
 'review-add': ['Review adding', '列入加碼研究'],
 'review-reduce': ['Review reducing', '列入減碼研究'],
 watch: ['Continue monitoring', '維持觀察']
};
const filingCoverage: Record<string, [string, string]> = {
 current: ['SEC coverage active', 'SEC 申報已接入'],
 partial: ['Feed observation incomplete', '來源觀測不完整'],
 stale: ['Feed needs refresh', '來源資料待更新'],
 uncovered: ['Outside the SEC feed coverage', '此標的尚未接入申報資料']
};
const serviceStates: Record<string, [string, string]> = {
 ready: ['On-site analysis available', '可進行站內分析'],
 'not-configured': ['On-site ChatGPT is awaiting connection', '站內 ChatGPT 待連線'],
 available: ['On-site analysis needs current filing data', '站內分析須有近期申報資料']
};
const reviewErrors: Record<string, [string, string]> = {
 insufficient: ['The search did not return enough citable evidence.', '本次搜尋的可引用資料不足。'],
 'rate-limited': ['Please wait up to 45 seconds before starting another analysis.', '請等待最多 45 秒再分析下一檔。'],
 'key-rejected': ['OpenAI rejected the key or this model is unavailable to the key. Check the project permissions.', 'OpenAI 未接受這組金鑰。請確認金鑰有效，且專案允許使用此模型。'],
 'key-unavailable': ['Please reconnect your OpenAI key.', '請重新連結你的 OpenAI 金鑰。'],
 'provider-limit': ['Check your OpenAI API project’s balance or usage limits.', '請查看 OpenAI API 專案的餘額或用量限制。']
};
const researchStances: Record<string, [string, string]> = {
 supportive: ['Supportive evidence', '證據正向'], adverse: ['Risk factors stand out', '風險因素突出'],
 mixed: ['Mixed evidence', '多空證據並存'], insufficient: ['Evidence is incomplete', '證據不足']
};

function ExternalResearch({locale, position, secondary}: {locale: string; position: ReviewRow['position']; secondary: boolean}) {
 const t = (en: string, zh: string) => locale === 'zh-hant' ? zh : en;
 const [copy, setCopy] = useState<'copied' | 'manual' | null>(null);
 const field = useRef<HTMLTextAreaElement>(null);
 const prompt = portfolioResearchPrompt(position, locale);

 useEffect(() => {
  if (copy === 'manual') {
   field.current?.focus();
   field.current?.select();
  }
 }, [copy]);

 async function copyPrompt() {
  try {
   await navigator.clipboard.writeText(prompt);
   setCopy('copied');
  } catch {
   setCopy('manual');
  }
 }

 return <div className="portfolio-external-research">
  <div className="actions">
   <button className={`btn${secondary ? '' : ' primary'}`} onClick={() => void copyPrompt()}>{t('Copy research prompt', '複製研究題目')}</button>
   <a className="btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">{t('Open ChatGPT', '開啟 ChatGPT')} ↗</a>
  </div>
  <p className="portfolio-muted" role="status">{copy === 'copied'
   ? t('Prompt copied. Paste it into ChatGPT to see the analysis.', '已複製題目。貼到 ChatGPT 就能查看分析。')
   : t('Paste the prompt into ChatGPT. Its reply appears there.', '將研究題目貼到 ChatGPT，在 ChatGPT 查看回覆。')}</p>
  {copy === 'manual' && <label className="portfolio-copy-field">{t('Copy this prompt to use in ChatGPT', '請手動複製以下題目')}
   <textarea ref={field} readOnly value={prompt} rows={5}/>
  </label>}
 </div>;
}

export function PortfolioEvidencePanel({locale, rows, evidence, officialNews, ai, onConnectionChange, selection, onSelect, headingRef}: {
 locale: string; rows: ReviewRow[]; evidence: Evidence[]; officialNews?: ReturnType<typeof officialPortfolioNews>; ai: PortfolioAIAvailability;
 selection: string; onSelect: (key: string) => void; onConnectionChange: (value: PortfolioAIAvailability) => void; headingRef: Ref<HTMLHeadingElement>;
}) {
 const zh = locale === 'zh-hant', t = (en: string, translated: string) => zh ? translated : en;
 const [reviews, setReviews] = useState<Record<string, ModelReview>>({});
 const [pending, setPending] = useState('');
 const personal = ai.personal === 'connected';
 const bySymbol = new Map(evidence.map(item => [`${item.market}:${item.symbol}`, item]));
 const evidenceFor = ({position}: ReviewRow) => bySymbol.get(`${position.market}:${position.symbol}`);
 const hasCurrentEvidence = (facts?: Evidence) => facts?.scope === 'current' && Boolean(facts.latestQuarterEnd);
 const row = rows.find(item => portfolioKey(item.position) === selection)
  ?? (!personal && ai.status === 'available' ? rows.find(item => hasCurrentEvidence(evidenceFor(item))) : undefined)
  ?? rows[0];
 if (!row) return null;
 const id = portfolioKey(row.position);
 const {market, symbol} = row.position;
 const researchKey = `${locale}:${market}:${symbol}`;
 const facts = evidenceFor(row);
 const review = reviews[researchKey];
 const direction = directions[portfolioResearchDirection(row, facts, review)];
 const links = positionResearchLinks(locale, row.position);
 const service = review?.status === 'not-configured' ? 'not-configured' : ai.status;
 const ready = service === 'available' && (personal || hasCurrentEvidence(facts));
 const serviceText = personal ? ['Personal key saved', '已儲存個人金鑰'] as const
  : !ready && ai.personal === 'disconnected' ? ['Connect your API key to start', '連結個人 API 金鑰即可開始'] as const
  : serviceStates[ready ? 'ready' : service] ?? ['On-site analysis unavailable', '站內分析暫不可用'];
 const filingState = facts && filingCoverage[facts.scope];

 async function run() {
  if (pending || !ready) return;
  setPending(researchKey);
  try {
   const response = await fetch('/api/portfolio-ai', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({market, symbol, locale}), cache: 'no-store'});
   const result = await response.json();
   if (response.status === 403 && result.status === 'restricted') {onConnectionChange(result); return;}
   setReviews(previous => ({...previous, [researchKey]: typeof result.status === 'string' ? result : {status: 'unavailable'}}));
  } catch {
   setReviews(previous => ({...previous, [researchKey]: {status: 'unavailable'}}));
  } finally { setPending(''); }
 }

 return <section id="portfolio-evidence" className="portfolio-evidence" aria-labelledby="portfolio-evidence-title">
  <div className="portfolio-heading">
   <div>
    <h3 id="portfolio-evidence-title" ref={headingRef} tabIndex={-1}>{t('ChatGPT holding research', 'ChatGPT 持倉研究')}</h3>
    <p className={`portfolio-service-state${ready ? ' ready' : ''}`}>{t(...serviceText)}</p>
   </div>
   <label className="portfolio-filter">{t('Holding to research', '要研究的標的')}
    <select value={id} onChange={event => onSelect(event.target.value)}>{rows.map(({position}) => {
     const key = portfolioKey(position);
     return <option key={key} value={key}>{position.symbol} · {position.market} · {position.account}</option>;
    })}</select>
   </label>
  </div>
  <PortfolioOpenAIConnection locale={locale} ai={ai} disabled={Boolean(pending)} onChange={value => {setReviews({}); onConnectionChange(value);}}/>
  {ready && <div className="portfolio-native-research">
   <button className="btn primary" disabled={Boolean(pending)} onClick={() => void run()}>{pending === researchKey ? t('Analyzing…', '分析中…') : review ? t('Run analysis again', '重新分析') : t('Analyze with ChatGPT', '使用 ChatGPT 分析')}</button>
   <p className="portfolio-muted">{ai.model} · {personal ? t('Searches public sources using your API key.', '使用你的 API 金鑰搜尋公開資料。') : t('Uses public filings and financial figures for this symbol.', '使用該標的公開申報與財報數字。')}</p>
  </div>}
  {review?.status === 'web-reviewed' && <div className="portfolio-ai-result" role="status">
   <h4>{symbol} · {t('ChatGPT analysis', 'ChatGPT 分析結果')}</h4>
   <small>{review.listing} · {review.asOf} · {review.model}</small>
   {review.stance && researchStances[review.stance] && <p><strong>{t('Research assessment', '研究判讀')}</strong> {t(...researchStances[review.stance])}</p>}
   <p><strong>{t('Key findings', '重點摘要')}</strong> {review.findings}</p>
   <p><strong>{t('Risks and conditions to check', '風險與待確認條件')}</strong> {review.risk || '—'}</p>
   <p><strong>{t('Sources cited', '引用來源')}</strong> {review.sources?.map((source, index) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" title={source.title}>[{index + 1}] </a>)}</p>
   <p><strong>{t('Dated events found in this search', '本次搜尋找到的具日期事件')}</strong> · {t('7 days', '近 7 天')} {review.count7} · {t('30 days', '近 30 天')} {review.count30}</p>
   {!!review.events?.length && <ul className="portfolio-evidence-sources">{review.events.map(event => <li key={event.url}><a href={event.url} target="_blank" rel="noreferrer">{event.date} · {event.title} ↗</a></li>)}</ul>}
  </div>}
  {review?.status === 'reviewed' && <div className="portfolio-ai-result" role="status">
   <h4>{symbol} · {t('ChatGPT analysis', 'ChatGPT 分析結果')}</h4>
   <small>{review.model} · {t('Research preview', '研究測試版')}{review.reviewedAt && ` · ${new Date(review.reviewedAt).toLocaleString(zh ? 'zh-TW' : 'en-US', {timeZone: 'Asia/Taipei'})}`}</small>
   <p><strong>{t('Key findings', '重點摘要')}</strong> {zh ? review.summary?.zh : review.summary?.en}</p>
   <p><strong>{t('Counterpoint and open questions', '反向證據與待確認事項')}</strong> {zh ? review.counterpoint?.zh : review.counterpoint?.en}</p>
   <p><strong>{t('Price and evidence status', '門檻與證據狀態')}</strong> {t(...direction)}</p>
   {!!review.citations?.length && <small>SEC · {review.citations.join(' · ')}</small>}
  </div>}
  {review && !['reviewed', 'web-reviewed'].includes(review.status) && <p role="status" className="portfolio-muted">{t(...(reviewErrors[review.status] ?? ['On-site analysis is temporarily unavailable.', '站內分析暫時無法使用。']))}</p>}
  <ExternalResearch key={researchKey} locale={locale} position={row.position} secondary={ready || ai.personal === 'disconnected'}/>
  <details className="portfolio-csv portfolio-evidence-details">
   <summary>{t('Filing counts and sources', '申報數量與資料來源')}</summary>
   <dl className="portfolio-metrics">
    <div><dt>{t('SEC filings · 7 days', 'SEC 申報 · 7 天')}</dt><dd>{facts?.count7 ?? '—'}</dd></div>
    <div><dt>{t('SEC filings · 30 days', 'SEC 申報 · 30 天')}</dt><dd>{facts?.count30 ?? '—'}</dd></div>
    <div><dt>{t('General media news', '一般媒體新聞')}</dt><dd>{t('Unavailable', '未接入')}</dd></div>
   </dl>
   <p className="portfolio-muted">{filingState ? t(...filingState) : t('No filing data for this holding.', '此標的沒有申報資料。')}{facts?.retrievedAt && ` · ${t('Retrieved', '擷取')} ${new Date(facts.retrievedAt).toLocaleString(zh ? 'zh-TW' : 'en-US', {timeZone: 'Asia/Taipei'})}`} · {t('Counts measure distinct available filings.', '數量以不同的可用申報文件計算。')}</p>
   {!!facts?.newerEarnings && <p className="portfolio-message" role="status">{t('Newer earnings filing is available. Financial figures still end on', '已有較新的財報公告。本站數字目前止於')} {facts.latestQuarterEnd ?? '—'} · <a href={facts.newerEarnings.url} target="_blank" rel="noreferrer">{facts.newerEarnings.date} · SEC ↗</a></p>}
   {!!facts?.filings.length && <ul className="portfolio-evidence-sources">{facts.filings.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.date} · {source.form} · {source.id} ↗</a></li>)}</ul>}
   {officialNews && <details className="portfolio-csv"><summary>{t('Official macro releases · 7 days', '官方總經發布 · 7 天')} · {officialNews.sources ? officialNews.count : '—'}</summary><p className="portfolio-muted">{officialNews.from} – {officialNews.through} · {t('Federal Reserve and BLS market context.', '聯準會與 BLS 市場背景。')}{officialNews.sources < 2 && ' ' + t('Source coverage is incomplete.', '來源覆蓋不完整。')}</p>{!!officialNews.latest.length && <ul className="portfolio-evidence-sources">{officialNews.latest.map(item => <li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.published} · {item.title} ↗</a></li>)}</ul>}</details>}
   {links && <p><a className="text-link" href={links.profile}>{t('View security profile', '查看標的資料')} ↗</a></p>}
  </details>
 </section>;
}
