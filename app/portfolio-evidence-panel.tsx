'use client';

import {useEffect, useId, useRef, useState, type ReactNode, type Ref} from 'react';
import {portfolioEvidenceHref, portfolioResearchDirection, portfolioResearchPrompt} from './portfolio-evidence.mjs';
import type {officialPortfolioNews, portfolioEvidence} from './portfolio-evidence.mjs';
import {portfolioKey,positionResearchLinks,reviewPortfolio} from './portfolio.mjs';
import {PortfolioOpenAIConnection, type PortfolioAIAvailability} from './portfolio-openai-connection';
import {bilingualWorkspaceLocale} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';

type Evidence = ReturnType<typeof portfolioEvidence>[number];
type ReviewRow = ReturnType<typeof reviewPortfolio>[number];
type ModelText = {en: string; zh: string};
export type ModelReview = {status: string; mode?: string; model?: string; reviewedAt?: string; savedAt?:string|null; locale?:string; stance?: string; summary?: ModelText; counterpoint?: ModelText; citations?: string[];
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
 'provider-credits': ['OpenAI reports that your API credit balance is exhausted.', 'OpenAI 回報 API 點數餘額已用完。'],
 'provider-spend-limit': ['OpenAI reports that a spending or usage limit was reached.', 'OpenAI 回報已達 API 支出或用量上限。'],
 'provider-quota': ['OpenAI reports insufficient API quota. Check billing and usage limits.', 'OpenAI 回報 API 額度不足。請查看計費與用量上限。'],
 'provider-rate-limit': ['OpenAI is temporarily limiting the request rate. Wait before trying again.', 'OpenAI 暫時限制請求頻率。請稍候再試。'],
 'provider-limit': ['OpenAI returned a usage limit error. Check API billing and limits for the key’s project.', 'OpenAI 回傳用量限制。請查看這組金鑰所屬專案的 API 計費與上限。']
};
const openAIBilling = 'https://platform.openai.com/settings/organization/billing/overview';
const openAILimits = 'https://platform.openai.com/settings/organization/limits';
const completed = (review?:ModelReview|null) => review?.status==='web-reviewed'||review?.status==='reviewed';
const researchStances: Record<string, [string, string]> = {
 supportive: ['Supportive evidence', '證據正向'], adverse: ['Risk factors stand out', '風險因素突出'],
 mixed: ['Mixed evidence', '多空證據並存'], insufficient: ['Evidence is incomplete', '證據不足']
};

export function PortfolioEvidenceLink({url,children,className,arrow=false,title}: {url:unknown;children:ReactNode;className?:string;arrow?:boolean;title?:string}) {
 const href=portfolioEvidenceHref(url);
 return href?<a href={href} className={className} target="_blank" rel="noopener noreferrer" title={title}>
  {children}{arrow&&<span aria-hidden="true"> ↗</span>}</a>:<>{children}</>;
}

function ExternalResearch({locale, position, secondary}: {locale: string; position: ReviewRow['position']; secondary: boolean}) {
 const t = (en: string, zh: string) => memberPortfolioText(locale,en,zh);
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

export function PortfolioEvidencePanel({locale, rows, evidence, officialNews, ai, onConnectionChange, selection, onSelect, headingRef, expandSources = false, single = false, result, onReview}: {
 locale: string; rows: ReviewRow[]; evidence: Evidence[]; officialNews?: ReturnType<typeof officialPortfolioNews>; ai: PortfolioAIAvailability;
 selection: string; onSelect: (key: string) => void; onConnectionChange: (value: PortfolioAIAvailability) => void; headingRef: Ref<HTMLHeadingElement>; expandSources?: boolean; single?:boolean; result?:ModelReview; onReview?:(review:ModelReview)=>void;
}) {
 const zh = locale === 'zh-hant';
 const t = (en: string, zh: string) => memberPortfolioText(locale,en,zh);
 const [reviews, setReviews] = useState<Record<string, ModelReview>>({});
 const [pending, setPending] = useState('');
 const [archive,setArchive]=useState<{key:string;review?:ModelReview;failed?:boolean}|null>(null);
 const instance=useId();
 const sectionId=`portfolio-evidence-${instance}`;
 const evidenceLocale=bilingualWorkspaceLocale(locale);
 const personal = ai.personal === 'connected';
 const bySymbol = new Map(evidence.map(item => [`${item.market}:${item.symbol}`, item]));
 const evidenceFor = ({position}: ReviewRow) => bySymbol.get(`${position.market}:${position.symbol}`);
 const hasCurrentEvidence = (facts?: Evidence) => facts?.scope === 'current' && Boolean(facts.latestQuarterEnd);
 const row = rows.find(item => portfolioKey(item.position) === selection)
  ?? (!personal && ai.status === 'available' ? rows.find(item => hasCurrentEvidence(evidenceFor(item))) : undefined)
  ?? rows[0];
 const market=row?.position.market, symbol=row?.position.symbol;
 const researchKey = `${evidenceLocale}:${market}:${symbol}`;
 useEffect(()=>{
  if(!market||!symbol||ai.status==='restricted')return;
  const abort=new AbortController();
  const query=new URLSearchParams({market,symbol,locale:evidenceLocale});
  fetch(`/api/portfolio-ai?${query}`,{cache:'no-store',signal:abort.signal})
   .then(async response=>{if(!response.ok)throw Error();return response.json();})
   .then(({review})=>{
    if(abort.signal.aborted)return;
    const saved=completed(review)?review:undefined;
    setArchive(current=>current?.key===researchKey&&current.review?.savedAt&&current.review.savedAt>=(saved?.savedAt??'')
     ?current:{key:researchKey,review:saved});
   })
   .catch(()=>{
    if(!abort.signal.aborted)setArchive(current=>current?.key===researchKey&&current.review?current:{key:researchKey,failed:true});
   });
  return ()=>abort.abort();
 },[market,symbol,evidenceLocale,researchKey,ai.status]);
 if (!row) return null;
 const id = portfolioKey(row.position);
 const facts = evidenceFor(row);
 const stored=archive?.key===researchKey?archive:undefined;
 const attempt=reviews[researchKey]??(result&&(!result.locale||result.locale===evidenceLocale)?result:undefined);
 const currentReview=completed(attempt)?attempt:undefined;
 const review=currentReview??stored?.review??attempt;
 const hasResult=completed(review);
 const failedAttempt=attempt&&!currentReview;
 const reviewStatus=failedAttempt?attempt.status:review?.status??'';
 const direction = directions[portfolioResearchDirection(row, facts, currentReview)];
 const links = positionResearchLinks(locale, row.position);
 const service = review?.status === 'not-configured' ? 'not-configured' : ai.status;
 const ready = service === 'available' && (personal || hasCurrentEvidence(facts));
 const serviceText = personal ? ['Personal key saved', '已儲存個人金鑰'] as const
  : !ready && ai.personal === 'disconnected' ? ['Connect your API key to start', '連結個人 API 金鑰即可開始'] as const
  : serviceStates[ready ? 'ready' : service] ?? ['On-site analysis unavailable', '站內分析暫不可用'];
 const filingState = facts && filingCoverage[facts.scope];
 const Heading = expandSources ? 'h2' : 'h3';

 async function run() {
  if (pending || !ready) return;
  setPending(researchKey);
  try {
   const response = await fetch('/api/portfolio-ai', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({market, symbol, locale:evidenceLocale}), cache: 'no-store'});
   const result = await response.json();
   if (response.status === 403 && result.status === 'restricted') {onConnectionChange(result); return;}
   const next:ModelReview = typeof result.status === 'string' ? {...result,locale:evidenceLocale} : {status: 'unavailable'};
   setReviews(previous => ({...previous, [researchKey]: next}));
   if (response.ok&&completed(next)) {
    if(next.savedAt)setArchive({key:researchKey,review:next});
    onReview?.(next);
   }
  } catch {
   setReviews(previous => ({...previous, [researchKey]: {status: 'unavailable'}}));
  } finally { setPending(''); }
 }

 return <section id={sectionId} className="portfolio-evidence" aria-labelledby={`${sectionId}-title`}>
  <div className="portfolio-heading">
   <div>
    <Heading id={`${sectionId}-title`} ref={headingRef} tabIndex={-1}>{single ? t('ChatGPT source check', 'ChatGPT 查證') : expandSources ? t('Evidence and ChatGPT', '參考資料與 ChatGPT') : t('ChatGPT holding research', 'ChatGPT 持倉研究')}</Heading>
    <p className={`portfolio-service-state${ready ? ' ready' : ''}`}>{t(serviceText[0],serviceText[1])}</p>
    {evidenceLocale!==locale&&<p className="portfolio-muted">{t('The analysis is available in English.','分析內容提供英文版。')}</p>}
   </div>
   {!single&&<label className="portfolio-filter">{t('Holding to research', '要研究的標的')}
    <select value={id} onChange={event => onSelect(event.target.value)}>{rows.map(({position}) => {
     const key = portfolioKey(position);
     return <option key={key} value={key}>{position.symbol} · {position.market} · {position.account}</option>;
    })}</select>
   </label>}
  </div>
  <PortfolioOpenAIConnection locale={locale} ai={ai} disabled={Boolean(pending)} onChange={value => {setReviews({}); onConnectionChange(value);}}/>
  {ready && <div className="portfolio-native-research">
   <button className="btn primary" disabled={Boolean(pending)} onClick={() => void run()}>{pending === researchKey ? t('Analyzing…', '分析中…') : hasResult ? t('Run analysis again', '重新分析') : review ? t('Retry analysis', '重試分析') : t('Analyze with ChatGPT', '使用 ChatGPT 分析')}</button>
   <p className="portfolio-muted">{ai.model} · {personal ? t('Searches public sources using your API key.', '使用你的 API 金鑰搜尋公開資料。') : t('Uses public filings and financial figures for this symbol.', '使用該標的公開申報與財報數字。')}</p>
  </div>}
  {review?.savedAt&&<p className="portfolio-muted" role="status">{t('Saved research','已存查證')} · <time dateTime={review.savedAt}>
   {new Date(review.savedAt).toLocaleString(zh?'zh-TW':'en-US',{timeZone:'Asia/Taipei'})}</time></p>}
  {currentReview&&!currentReview.savedAt&&<p className="portfolio-message error" role="status">
   {t('The analysis is shown below. The database did not confirm the save.','下方可查看這次分析，資料庫暫未確認儲存。')}
  </p>}
  {stored?.failed&&!currentReview&&<p className="portfolio-muted" role="status">{t('Saved analysis could not be loaded.','無法讀取已存的查證。')}</p>}
  {review?.status === 'web-reviewed' && <div className="portfolio-ai-result" role="status">
   <h4>{symbol} · {t('ChatGPT analysis', 'ChatGPT 分析結果')}</h4>
   <small>{review.listing} · {review.asOf} · {review.model}{review.mode==='scheduled'&&<> · {t('Scheduled review','排程複核')}</>}</small>
   {review.stance && researchStances[review.stance] && <p><strong>{t('Research assessment', '研究判讀')}</strong> {t(...researchStances[review.stance])}</p>}
   <p><strong>{t('Key findings', '重點摘要')}</strong> {review.findings}</p>
   <p><strong>{t('Risks and conditions to check', '風險與待確認條件')}</strong> {review.risk || '—'}</p>
   <p><strong>{t('Sources cited', '引用來源')}</strong> {review.sources?.map((source, index) => <PortfolioEvidenceLink key={source.url} url={source.url} title={source.title}>[{index + 1}] </PortfolioEvidenceLink>)}</p>
   {review.count7!==undefined&&review.count30!==undefined&&<p><strong>{t('Dated events found in this search', '本次搜尋找到的具日期事件')}</strong> · {t('7 days', '近 7 天')} {review.count7} · {t('30 days', '近 30 天')} {review.count30}</p>}
   {!!review.events?.length && <ul className="portfolio-evidence-sources">{review.events.map(event => <li key={event.url}><PortfolioEvidenceLink url={event.url} arrow>{event.date} · {event.title}</PortfolioEvidenceLink></li>)}</ul>}
  </div>}
  {review?.status === 'reviewed' && <div className="portfolio-ai-result" role="status">
   <h4>{symbol} · {t('ChatGPT analysis', 'ChatGPT 分析結果')}</h4>
   <small>{review.model} · {t('Research preview', '研究測試版')}{review.reviewedAt && ` · ${new Date(review.reviewedAt).toLocaleString(zh ? 'zh-TW' : 'en-US', {timeZone: 'Asia/Taipei'})}`}</small>
   <p><strong>{t('Key findings', '重點摘要')}</strong> {zh ? review.summary?.zh : review.summary?.en}</p>
   <p><strong>{t('Counterpoint and open questions', '反向證據與待確認事項')}</strong> {zh ? review.counterpoint?.zh : review.counterpoint?.en}</p>
   <p><strong>{t('Price and evidence status', '門檻與證據狀態')}</strong> {t(...direction)}</p>
   {!!review.citations?.length && <small>SEC · {review.citations.join(' · ')}</small>}
  </div>}
  {(failedAttempt||review&&!hasResult) && <div role="status" className="portfolio-message portfolio-review-problem">
   <p>{t(...(reviewErrors[reviewStatus] ?? ['On-site analysis is temporarily unavailable.', '站內分析暫時無法使用。']))}</p>
   <div className="actions">
    {['provider-credits', 'provider-quota', 'provider-limit'].includes(reviewStatus) && <a className="text-link" href={openAIBilling} target="_blank" rel="noreferrer">{t('Open API billing', '查看 API 計費')} ↗</a>}
    {['provider-spend-limit', 'provider-quota', 'provider-limit', 'key-rejected'].includes(reviewStatus) && <a className="text-link" href={openAILimits} target="_blank" rel="noreferrer">{t('Open API limits', '查看 API 用量上限')} ↗</a>}
   </div>
  </div>}
  <ExternalResearch key={researchKey} locale={locale} position={row.position} secondary={ready || ai.personal === 'disconnected'}/>
  <details className="portfolio-csv portfolio-evidence-details" open={expandSources || undefined}>
   <summary>{t('Filing counts and sources', '申報數量與資料來源')}</summary>
   <dl className="portfolio-metrics">
    <div><dt>{t('SEC filings · 7 days', 'SEC 申報 · 7 天')}</dt><dd>{facts?.count7 ?? '—'}</dd></div>
    <div><dt>{t('SEC filings · 30 days', 'SEC 申報 · 30 天')}</dt><dd>{facts?.count30 ?? '—'}</dd></div>
    <div><dt>{t('General media news', '一般媒體新聞')}</dt><dd>{t('Unavailable', '未接入')}</dd></div>
   </dl>
   <p className="portfolio-muted">{filingState ? t(...filingState) : t('No filing data for this holding.', '此標的沒有申報資料。')}{facts?.retrievedAt && ` · ${t('Retrieved', '擷取')} ${new Date(facts.retrievedAt).toLocaleString(zh ? 'zh-TW' : 'en-US', {timeZone: 'Asia/Taipei'})}`} · {t('Counts measure distinct available filings.', '數量以不同的可用申報文件計算。')}</p>
   {!!facts?.newerEarnings && <p className="portfolio-message" role="status">{t('Newer earnings filing is available. Financial figures still end on', '已有較新的財報公告。本站數字目前止於')} {facts.latestQuarterEnd ?? '—'} · <PortfolioEvidenceLink url={facts.newerEarnings.url} arrow>{facts.newerEarnings.date} · SEC</PortfolioEvidenceLink></p>}
   {!!facts?.filings.length && <ul className="portfolio-evidence-sources">{facts.filings.map(source => <li key={source.id}><PortfolioEvidenceLink url={source.url} arrow>{source.date} · {source.form} · {source.id}</PortfolioEvidenceLink></li>)}</ul>}
   {officialNews && <details className="portfolio-csv"><summary>{t('Official macro releases · 7 days', '官方總經發布 · 7 天')} · {officialNews.sources ? officialNews.count : '—'}</summary><p className="portfolio-muted">{officialNews.from} – {officialNews.through} · {t('Federal Reserve and BLS market context.', '聯準會與 BLS 市場背景。')}{officialNews.sources < 2 && ' ' + t('Source coverage is incomplete.', '來源覆蓋不完整。')}</p>{!!officialNews.latest.length && <ul className="portfolio-evidence-sources">{officialNews.latest.map(item => <li key={item.url}><PortfolioEvidenceLink url={item.url} arrow>{item.published} · {item.title}</PortfolioEvidenceLink></li>)}</ul>}</details>}
   {links && <p><a className="text-link" href={links.profile}>{t('View security profile', '查看標的資料')} ↗</a></p>}
  </details>
 </section>;
}
