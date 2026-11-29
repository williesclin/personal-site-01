'use client';

import {useState} from 'react';
import {portfolioResearchDirection} from './portfolio-evidence.mjs';
import type {officialPortfolioNews, portfolioEvidence} from './portfolio-evidence.mjs';
import {portfolioKey,positionResearchLinks,reviewPortfolio} from './portfolio.mjs';

type Evidence = ReturnType<typeof portfolioEvidence>[number];
type ReviewRow = ReturnType<typeof reviewPortfolio>[number];
type ModelText = {en: string; zh: string};
type ModelReview = {status: string; model?: string; reviewedAt?: string; stance?: string; summary?: ModelText; counterpoint?: ModelText; citations?: string[]};
type Availability = {status: string; model: string | null};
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

export function PortfolioEvidencePanel({locale, rows, evidence, officialNews, ai}: {locale: string; rows: ReviewRow[]; evidence: Evidence[]; officialNews?: ReturnType<typeof officialPortfolioNews>; ai: Availability}) {
 const zh = locale === 'zh-hant', t = (en: string, translated: string) => zh ? translated : en;
 const [selection, setSelection] = useState('');
 const [reviews, setReviews] = useState<Record<string, ModelReview>>({});
 const [pending, setPending] = useState('');
 const assets = new Map(rows.map(row => [portfolioKey(row.position), row]));
 const id = assets.has(selection) ? selection : assets.keys().next().value;
 const row = id ? assets.get(id) : undefined;
 if (!id || !row) return null;
 const {market, symbol} = row.position;
 const researchKey = `${market}:${symbol}`;
 const facts = evidence.find(item => item.symbol === symbol && item.market === market);
 const review = reviews[researchKey];
 const direction = directions[portfolioResearchDirection(row, facts, review)];
 const links = positionResearchLinks(locale, row.position);
 const ready = ai.status === 'available' && facts?.scope === 'current' && !!facts.latestQuarterEnd;
 const state = facts && filingCoverage[facts.scope];

 async function run() {
  if (pending || !id) return;
  setPending(researchKey);
  try {
   const response = await fetch('/api/portfolio-ai', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({market, symbol}), cache: 'no-store'});
   const result = await response.json();
   setReviews(previous => ({...previous, [researchKey]: response.ok || result.status === 'not-configured' ? result : {status: 'unavailable'}}));
  } catch {
   setReviews(previous => ({...previous, [researchKey]: {status: 'unavailable'}}));
  } finally { setPending(''); }
 }

 return <section className="portfolio-evidence" aria-labelledby="portfolio-evidence-title">
  <div className="portfolio-heading"><div><h3 id="portfolio-evidence-title">{t('News and filing evidence', '新聞與申報證據')}</h3><p>{t('Review the underlying sources for a holding.', '選擇一檔持倉，查看數量、來源與待核對事項。')}</p></div>
   <label className="portfolio-filter">{t('Holding', '持倉標的')} <select value={id} onChange={event => setSelection(event.target.value)}>{[...assets.entries()].map(([key, value]) => <option key={key} value={key}>{value.position.symbol} · {value.position.market} · {value.position.account}</option>)}</select></label>
  </div>
  <dl className="portfolio-metrics">
   <div><dt>{t('SEC filings · 7 days', 'SEC 申報 · 7 天')}</dt><dd>{facts?.count7 ?? '—'}</dd></div>
   <div><dt>{t('SEC filings · 30 days', 'SEC 申報 · 30 天')}</dt><dd>{facts?.count30 ?? '—'}</dd></div>
   <div><dt>{t('General media coverage', '一般媒體新聞')}</dt><dd>{t('Unavailable', '未接入')}</dd></div>
  </dl>
  <p className="portfolio-muted">{state ? t(...state) : t('No filing data for this holding.', '此標的沒有申報資料。')}{facts?.retrievedAt && ` · ${t('Retrieved', '擷取')} ${new Date(facts.retrievedAt).toLocaleString(zh ? 'zh-TW' : 'en-US', {timeZone: 'Asia/Taipei'})}`} · {t('Counts measure distinct available filings.','數量以不同的可用申報文件計算。')}</p>
  {!!facts?.newerEarnings && <p className="portfolio-message" role="status">{t('Newer earnings filing is available. Financial figures still end on', '已有較新的財報公告。本站數字目前止於')} {facts.latestQuarterEnd ?? '—'} · <a href={facts.newerEarnings.url} target="_blank" rel="noreferrer">{facts.newerEarnings.date} · SEC ↗</a></p>}
  {!!facts?.filings.length && <ul className="portfolio-evidence-sources">{facts.filings.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.date} · {source.form} · {source.id} ↗</a></li>)}</ul>}
  {officialNews && <details className="portfolio-csv"><summary>{t('Official macro releases · 7 days', '官方總經發布 · 7 天')} · {officialNews.sources ? officialNews.count : '—'}</summary><p className="portfolio-muted">{officialNews.from} – {officialNews.through} · {t('Federal Reserve and BLS market context.', '聯準會與 BLS 市場背景。')}{officialNews.sources < 2 && ' ' + t('Source coverage is incomplete.', '來源覆蓋不完整。')}</p>{!!officialNews.latest.length && <ul className="portfolio-evidence-sources">{officialNews.latest.map(item => <li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.published} · {item.title} ↗</a></li>)}</ul>}</details>}
  <div className="portfolio-heading portfolio-ai"><div><h4>{t('GPT-6.2 research review', 'GPT‑6.2 研究複核')}</h4><p>{t('The model sees public evidence for this symbol. The review status also checks your price thresholds and a verified close.', '模型讀取該標的的公開證據。加減碼研究狀態另需符合自訂價格門檻及合格收盤價。')}</p></div>
   <div className="actions">{ready && <button className="btn" disabled={Boolean(pending)} onClick={() => void run()}>{pending === researchKey ? t('Reviewing…', '分析中…') : review ? t('Refresh AI review', '重新分析') : t('Review with AI', 'AI 分析')}</button>}{links && <a className="btn" href={links.profile}>{t('Open profile', '查看標的')} ↗</a>}</div>
  </div>
  {ai.status === 'not-configured' && <p className="portfolio-muted">{t('The AI service is awaiting site configuration.', 'AI 服務待網站設定。')}</p>}
  {ai.status === 'restricted' && <p className="portfolio-muted">{t('AI review requires effective Research or Pro access.', 'AI 複核需有效 Research 或 Pro 資格。')}</p>}
  {ai.status === 'demo' && <p className="portfolio-muted">{t('The demo uses sample holdings and does not request AI analysis.', '示範使用合成持倉，提供介面試用。')}</p>}
  {ai.status === 'available' && !ready && <p className="portfolio-muted">{t('This holding needs current source coverage before AI review.', '此標的須先補齊近期來源，才可進行 AI 複核。')}</p>}
  {review?.status === 'reviewed' ? <div className="portfolio-ai-result" role="status"><strong>{t(...direction)}</strong><small>{review.model} · {t('Shadow review', '影子測試')}</small><p>{zh ? review.summary?.zh : review.summary?.en}</p><p>{zh ? review.counterpoint?.zh : review.counterpoint?.en}</p>{!!review.citations?.length && <small>SEC · {review.citations.join(' · ')}</small>}</div> : review && <p role="status" className="portfolio-muted">{review.status === 'insufficient' ? t('Insufficient verified evidence.', '已核對的證據不足。') : t('AI review is temporarily unavailable.', 'AI 複核暫時無法使用。')}</p>}
 </section>;
}
