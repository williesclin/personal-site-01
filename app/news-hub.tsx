import {OfficialNews} from './cross-assets';
import {loginHref} from './return-path.mjs';
import {useMemberAccess} from './use-member-access';
import React,{useEffect,useState} from 'react';
import {newsPreview} from './news-preview.generated.mjs';
import {filterNews,safeSECLink} from './news-engine.mjs';
import {COMPANIES} from './equity-engine.mjs';
import {findInstrument,instrumentHref} from './instrument-catalog.mjs';
import {EditorialCards,InstrumentLinks,PublicCompanyNews,StockArticleDirectory,UpcomingMarketEvents,featuredSymbols} from './public-market-updates';
import {FollowedNewsList,ShareButton} from './public-engagement';
import './news-hub.css';
export function NewsArticle({locale,item}:{locale:string;item:any}){
 const zh=locale==='zh-hant', article=item[locale];
 const symbols=(item.symbols || []).filter((symbol:string)=>findInstrument(symbol));
 const path=`/${locale}/news/${item.id}/`;
 const stockResearch=item.category==='stock-research'&&symbols.length>0;
 const indexPath=stockResearch?`/${locale}/news/?stock=${encodeURIComponent(symbols[0])}#stock-articles`:`/${locale}/news/`;
 return <article className="public-article">
  <a href={indexPath}>← {stockResearch?(zh?'個股文章':'Stock articles'):(zh?'新聞與事件':'News & events')}</a>
  <h1>{article.title}</h1>
  <p className="public-lead">{article.summary}</p>
  <p className="public-meta">
   {item.author || 'QuantPath Labs'} · {zh?'發布':'Published'} <time dateTime={item.published}>{item.published}</time>
   {item.updated!==item.published&&<> · {zh?'更新':'Updated'} <time dateTime={item.updated}>{item.updated}</time></>}
   {item.disclosed&&<> · {zh?'公司公告':'Company release'} <time dateTime={item.disclosed}>{item.disclosed}</time></>}
  </p>
  <InstrumentLinks locale={locale} symbols={symbols}/>
  {article.image&&<img className="market-article-image" src={article.image} alt={article.imageAlt || ''} width={1200} height={630}/>}
  {article.sections.map(([heading,body]:[string,string])=><section key={heading}><h2>{heading}</h2>{body.split('\n\n').map((paragraph,index)=><p key={index}>{paragraph}</p>)}</section>)}
  <section><h2>{zh?'原始來源':'Original sources'}</h2><ul>{item.sources.map((source:{url:string;urlZh?:string;label:string;labelZh?:string})=><li key={source.url}><a href={zh?(source.urlZh||source.url):source.url} rel="noreferrer">{zh?(source.labelZh||source.label):source.label}</a></li>)}</ul></section>
  <div className="public-actions">
   {symbols.length>0&&<a className="btn primary" href={instrumentHref(locale,symbols[0])}>{zh?'查看及追蹤標的':'View and follow the instrument'} · {symbols[0]} →</a>}
   <ShareButton locale={locale} path={path} title={article.title}/>
  </div>
  <p className="public-meta">{zh?'本文整理公開資料及研究觀點。投資可能虧損。':'This article covers public information and research views. Investments can lose value.'}</p>
 </article>;
}
export function NewsHub({locale='en'}:{locale?:string;member?:boolean}){
 const zh=locale==='zh-hant',t=(a:string,b:string)=>zh?b:a;
 const access=useMemberAccess(),plan=access.status==='ready'?access.access.plan:'free',checking=access.status==='loading';
 const [publicSymbol,setPublicSymbol]=useState('all');
 const [linkedArticleSymbol,setLinkedArticleSymbol]=useState('all');
 const [archiveOpen,setArchiveOpen]=useState(false);
 const publicSymbols=[...new Set([...featuredSymbols,'AVGO','AMZN','ASML','2317','2382','2454','3711',...newsPreview.documents.flatMap(item=>item.symbols)])];
 if (publicSymbol!=='all'&&!publicSymbols.includes(publicSymbol)) publicSymbols.push(publicSymbol);
 useEffect(()=>{
  const filters = new URLSearchParams(location.search);
  const symbol = filters.get('symbol');
  const stock = filters.get('stock');
  if (symbol&&findInstrument(symbol)) setPublicSymbol(symbol);
  if (stock&&findInstrument(stock)?.type==='stock') setLinkedArticleSymbol(stock);
  if (location.hash.startsWith('#event-')||location.hash==='#events-heading') setArchiveOpen(true);
 },[]);
 function selectPublicSymbol(symbol:string){
  setPublicSymbol(symbol);
  const url = new URL(location.href);
  if (symbol==='all') url.searchParams.delete('symbol'); else url.searchParams.set('symbol',symbol);
  history.replaceState(history.state,'',url.pathname+url.search+url.hash);
  window.dispatchEvent(new Event('qpl-search-change'));
 }
 const [error,setError]=useState(false),[loading,setLoading]=useState(false),[attempt,setAttempt]=useState(0),[rows,setRows]=useState<any[]>(newsPreview.documents),[hasMore,setHasMore]=useState(false),[page,setPage]=useState(0),[symbol,setSymbol]=useState(()=>{const value=typeof window==='undefined'?'all':new URLSearchParams(window.location.search).get('symbol');return COMPANIES.some(c=>c.symbol===value)?value:'all'}),[query,setQuery]=useState('');
 const full=plan==='research'||plan==='pro';
 useEffect(()=>{if(!full){setRows(newsPreview.documents);return;}const ac=new AbortController();setLoading(true);setRows([]);setError(false);fetch('/api/news-events?'+new URLSearchParams({symbol,page:String(page)}),{signal:ac.signal}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(!Array.isArray(d.documents))throw Error();return d}).then(d=>{if(!ac.signal.aborted){setRows(d.documents);setHasMore(d.hasMore)}}).catch(e=>{if(e.name!=='AbortError')setError(true)}).finally(()=>{if(!ac.signal.aborted)setLoading(false)});return()=>ac.abort()},[full,symbol,page,attempt]);
 useEffect(()=>{
  if (!archiveOpen || loading || checking || !location.hash.startsWith('#event-')) return;
  const frame=requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
  return ()=>cancelAnimationFrame(frame);
 },[archiveOpen,loading,checking]);
 const visible=filterNews(rows,query,'all').filter(d=>full||symbol==='all'||d.symbols.includes(symbol));
 const date=(v:string|null)=>v?new Intl.DateTimeFormat(zh?'zh-TW':'en-GB',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(v)):'—';
 return <div className="news-hub">
 <header className="news-heading">
  <h1>{t('Market, stock and ETF updates','市場、股票與 ETF 最新消息')}</h1>
  <p className="public-lead">{t('Read what changed, open the original announcement, and check what is due next.','先看發生了什麼，再查原始公告與下一次發布時間。')}</p>
  <div className="search-tabs" aria-label={t('Page sections','頁面章節')}>
   <a className="btn" href="#stock-articles">{t('Stock articles','個股文章')}</a>
   <a className="btn" href="#official-company-updates">{t('Company updates','公司公告')}</a>
   <a className="btn" href="#upcoming-market-events">{t('Upcoming events','未來事件')}</a>
   <a className="btn" href="#tracked-stocks">{t('Follow stocks & ETFs','追蹤股票與 ETF')}</a>
  </div>
 </header>
 <section className="market-front-section" aria-labelledby="editorial-heading">
  <div className="news-section-head"><h2 id="editorial-heading">{t('Editor’s picks','編輯精選')}</h2><a href={`/${locale}/library/`}>{t('Research guides','研究指南')} →</a></div>
  <EditorialCards locale={locale}/>
 </section>
 <section id="stock-articles" className="market-front-section" aria-labelledby="stock-articles-heading">
  <div className="news-section-head"><h2 id="stock-articles-heading">{t('Stock research articles','個股研究文章')}</h2></div>
  <StockArticleDirectory locale={locale} initialSymbol={linkedArticleSymbol}/>
 </section>
 <section id="official-company-updates" className="market-front-section" aria-labelledby="official-company-heading">
  <div className="news-section-head"><h2 id="official-company-heading">{t('Official company updates','官方公司公告')}</h2></div>
  <div className="news-filters">
   <label>{t('Stock or ETF','股票或 ETF')} <select value={publicSymbol} onChange={event=>selectPublicSymbol(event.target.value)}><option value="all">{t('All covered instruments','全部涵蓋標的')}</option>{publicSymbols.map(symbol=><option key={symbol} value={symbol}>{symbol} · {findInstrument(symbol)?.name}</option>)}</select></label>
   {publicSymbol!=='all'&&<a href={instrumentHref(locale,publicSymbol)}>{t('View instrument & follow','查看標的與追蹤')} →</a>}
  </div>
  <PublicCompanyNews locale={locale} symbol={publicSymbol==='all'?undefined:publicSymbol}/>
 </section>
 <section id="upcoming-market-events" className="market-front-section" aria-labelledby="upcoming-events-heading">
  <div className="news-section-head"><h2 id="upcoming-events-heading">{t('Next scheduled releases','接下來的官方發布')}</h2><a href={`/${locale}/macro/#calendar`}>{t('Economic calendar','經濟日曆')} →</a></div>
  <UpcomingMarketEvents locale={locale}/>
 </section>
 <section id="tracked-stocks" className="market-front-section" aria-labelledby="tracked-stocks-heading">
  <h2 id="tracked-stocks-heading">{t('Follow stocks & ETFs','追蹤股票與 ETF')}</h2>
  <FollowedNewsList locale={locale}/>
  <div className="market-follow-picker">
   {featuredSymbols.map(symbol=><a key={symbol} className="btn" href={instrumentHref(locale,symbol)}>{symbol==='2330'?t('TSMC · 2330','台積電 · 2330'):symbol}</a>)}
  </div>
 </section>
 <details className="public-note news-source-fold"><summary>{t('Original economic releases and source status','經濟公告原文與來源狀態')}</summary><OfficialNews locale={locale}/></details>
 <details className="public-note news-source-fold" open={archiveOpen} onToggle={event=>setArchiveOpen(event.currentTarget.open)}>
  <summary>{t('SEC filing archive','SEC 申報歷史')}</summary>
 <section aria-labelledby="events-heading"><div className="news-section-head"><h2 id="events-heading">{t('Official filing events','官方申報事件')}</h2><span className="news-tag">{t('Source records · not AI signals','來源紀錄 · 非 AI 訊號')}</span></div>
 {!full&&<div className="news-access"><strong>{t('Public preview · NVIDIA','公開預覽 · NVIDIA')}</strong><p>{t('Up to three recent NVIDIA observations. Broader company records require active Research or Pro access. Subscriptions are not on sale.','最多三筆近期 NVIDIA 觀測。其他公司的完整來源紀錄需有效 Research 或 Pro 資格；訂閱尚未銷售。')}</p><div className="news-actions"><a className="btn" href={`/${locale}/study/?case=ai-capex`}>{t('Event → comparison → save','事件 → 比較 → 保存')}</a><a className="btn" href={access.status==='ready'?`/${locale}/pricing/`:loginHref(locale,`/${locale}/news/`,symbol==='all'?'':'?symbol='+symbol)}>{access.status==='ready'?t('Membership availability','會員方案狀態'):t('Sign in for member events','登入查看會員事件')}</a><a href={`/${locale}/research/`}>{t('Compare the financial facts','比較財報事實')} →</a></div></div>}
 <p className="news-meta">{full?t('Records read from the research database. Dates are shown in UTC; date-only filings have no inferred time.','來源紀錄讀取自研究資料庫。時間採 UTC；只有日期的申報不補造時間。'):t('Preview snapshot retrieved (UTC): ','預覽快照擷取時間（UTC）：')+newsPreview.retrievedAt}</p>
 <p>{t('A filing date is not necessarily the event date. Historical backfills are not new alerts. These observations are not a comprehensive news feed, social attention, or sentiment analysis.','申報日不一定是事件日；歷史回補不當作新警示。這些觀測不代表完整新聞、社群聲量或情緒分析。')}</p>
 <div className="news-filters">{<label>{t('Company','公司')}<select value={symbol} onChange={e=>{setSymbol(e.target.value);setPage(0);setQuery('')}}><option value="all">{t('All companies','所有公司')}</option>{COMPANIES.map((c:any)=><option key={c.symbol} value={c.symbol}>{c.symbol} · {c.name}</option>)}</select></label>}<label>{t('Search these displayed records','搜尋本頁紀錄')}<input type="search" maxLength={100} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Company, form or keyword','公司、表單或關鍵字')}/></label><button className="btn" onClick={()=>{setQuery('');setSymbol('all');setPage(0)}}>{t('Reset filters','重設篩選')}</button></div>
 {checking||loading?<p role="status">{t('Loading source records…','載入來源紀錄…')}</p>:(error||access.status==='error')?<div role="alert" className="news-empty"><p>{t('Source access could not be confirmed. This does not mean there were no filings.','無法確認來源存取狀態，不代表沒有申報。')}</p><button className="btn" onClick={()=>{access.retry();setAttempt(a=>a+1)}}>{t('Retry','重試')}</button><a href={loginHref(locale,`/${locale}/news/`,symbol==='all'?'':'?symbol='+symbol)}>{t('Sign in','登入')}</a></div>:<><p role="status" className="news-meta">{t('Displayed records','本頁顯示')}：{visible.length} / {rows.length}{full?' · '+t('Page','頁')+' '+(page+1):''}</p>{visible.length?<div className="news-grid">{visible.map((d:any)=><article id={'event-'+d.id} className="news-card" key={d.id}><div className="news-card-top"><span className="news-tag">SEC · {d.form||t('Filing','申報')}</span><span>{d.symbols.join(' · ')}</span></div><h3>{safeSECLink(d.url)?<a href={safeSECLink(d.url)!} target="_blank" rel="noreferrer">{d.title} ↗</a>:d.title}</h3><p>{d.summary?.[locale]||t('Read the original filing for details.','詳情請回查原始申報。')}</p><dl><div><dt>{t('Filed','申報日')}</dt><dd>{date(d.publishedOn)}</dd></div><div><dt>{t('Reported date / period end','報告日期／期末')}</dt><dd>{date(d.eventOn)}</dd></div><div><dt>{t('First recorded · UTC','首次記錄 · UTC')}</dt><dd>{d.firstSeenAt||'—'}</dd></div></dl>{d.backfill&&<small>{t('Historical backfill · no new-event alert','歷史回補 · 不發新事件警示')}</small>}</article>)}</div>:<div className="news-empty"><h3>{!full&&symbol!=='all'&&symbol!=='NVDA'?t('Company events require Research / Pro','此公司事件需 Research／Pro'):t('No matching records','沒有符合的紀錄')}</h3><p>{t('Clear the keyword or select another company. Missing observations are not zero market activity.','清除關鍵字或改選公司；缺少觀測不代表市場活動為零。')}</p><button className="btn" onClick={()=>{setQuery('');setSymbol('all');setPage(0)}}>{t('Show available records','顯示可用紀錄')}</button></div>}{full&&<div className="news-actions"><button className="btn" disabled={page===0} onClick={()=>{setPage(p=>p-1);setQuery('')}}>{t('Previous','上一頁')}</button><button className="btn" disabled={!hasMore} onClick={()=>{setPage(p=>p+1);setQuery('')}}>{t('Next','下一頁')}</button></div>}</>}
 </section></details><aside className="news-footnote"><strong>{t('Interpretation has limits','解讀有其限制')}</strong><p>{t('Coverage comes from selected official sources. Editorial opinions and company announcements are labeled on the page.','涵蓋經選擇的官方來源，並在頁面上標示編輯觀點與公司公告。')}</p></aside></div>
}
