import React,{useEffect,useState} from 'react';
import {researchCases,macroIndicators,officialCalendars,REVIEWED,pathHref} from './research-path-data.mjs';
import {initialJourney,journeyFromQuery,journeyQuery,validateJourney} from './research-journey.mjs';
import {instruments,instrumentHref,AI_SECTORS} from './instrument-catalog.mjs';
import {ETFS} from './etf-catalog.mjs';
import {filingURL} from './equity-engine.mjs';
import {useMemberAccess} from './use-member-access';
import {loginHref} from './return-path.mjs';
import {PLANS} from './membership.mjs';
import {FullMarketCalendar} from './market-calendar-panel';
import './research-path.css';
const words=(l:string)=>(en:string,zh:string)=>l==='zh-hant'?zh:en;
export function ResearchPathBanner({locale}:{locale:string}){const t=words(locale);return <section className="study-path-banner"><p className="eyebrow">{t('ONE CONNECTED RESEARCH PATH','一條完整研究路徑')}</p><h2>{t('Start with an event. Finish with your own judgment.','從事件開始，形成自己的判斷。')}</h2><p>{t('Macro → industry & companies → news → stocks / ETFs → comparison → saved notes.','總經 → 產業與公司 → 新聞事件 → 股票／ETF → 比較 → 保存筆記。')}</p><a className="btn" href={`/${locale}/macro/`}>{t('Explore macro & events','探索總經與事件')} →</a> <a className="btn" href={pathHref(locale,'inflation')}>{t('Start a guided comparison','開始引導式比較')} →</a></section>}
export function SourceMeta({source,url,period,updated,status,locale}:{source:string;url:string;period?:string|null;updated:string;status?:string;locale:string}){const t=words(locale);return <div className="study-meta"><a href={url} target="_blank" rel="noreferrer">{t('Source','來源')}: {source} ↗</a><br/>{t('Period','期間')}: {period||t('Not available','未取得')} · {t('Checked','核對')}: {updated}<br/><span className={'study-status '+(status==='source_only'?'missing':'')}>{status==='source_only'?t('Source linked · values not connected','已連結來源 · 數值尚未接入'):t('Dated snapshot · check for revisions','具日期快照 · 請核對修訂')}</span></div>}
export function MacroPage({locale}:{locale:string}){
 const t=words(locale);
 const [market,setMarket]=useState('all');
 const indicatorMarkets=[
  ['all',t('All markets','全部市場')],['US',t('United States','美國')],['JP',t('Japan','日本')],
  ['EU',t('Euro area','歐元區')],['TW',t('Taiwan','台灣')],
 ];
 const regionRank=new Map(indicatorMarkets.map(([code],index)=>[code,index]));
 const displayIndicators=macroIndicators
  .filter(item=>market==='all'||item.market===market)
  .sort((a,b)=>(regionRank.get(a.market)??0)-(regionRank.get(b.market)??0));
 return <>
  <h1>{t('Market calendar and economic indicators','市場行事曆與總經指標')}</h1>
  <nav className="study-tags" aria-label={t('Page sections','頁面章節')}>
   <a href="#calendar">{t('Calendar','市場行事曆')}</a>
   <a href="#indicators">{t('Indicators','總經指標')}</a>
   <a href="#events">{t('Events → comparison','事件 → 比較')}</a>
  </nav>
  <section className="study-section" id="calendar" aria-labelledby="market-calendar-heading">
   <h2 id="market-calendar-heading">{t('Four-market calendar','四市場行事曆')}</h2>
   <p>{t('Official schedules and selected issuer announcements for the U.S., Japan, South Korea and Taiwan.',
         '收錄美國、日本、韓國及台灣的官方日程與部分發行機構公告。')}</p>
   <FullMarketCalendar locale={locale}/>
   <p className="study-meta">{t('Official calendars and source portals','官方日曆與來源入口')}</p>
   <div className="study-tags">{officialCalendars.map(([name,url])=>
    <a key={url} href={url} target="_blank" rel="noreferrer">{name} ↗</a>)}</div>
  </section>
  <section className="study-section" id="indicators">
   <h2>{t('Economic indicators','總經指標')}</h2>
   <div className="study-controls"><label>{t('Market','市場')}<select value={market} onChange={event=>setMarket(event.target.value)}>
    {indicatorMarkets.map(([value,name])=><option key={value} value={value}>{name}</option>)}
   </select></label></div>
   <p className="study-note">{t('Official releases with observation periods and check dates.',
    '官方發布的指標資料，附觀測期間和核對日期。')}</p>
   <div className="study-grid">{displayIndicators.map(item=>
    <article className="study-card" key={item.id}>
     <p className="eyebrow">{item.market}</p>
     <h3>{item.label[locale]}</h3>
     <p className="study-number">{item.value??'—'}{item.value!==null&&item.unit}</p>
     <SourceMeta locale={locale} source={item.source} url={item.url} period={item.period} updated={item.reviewed} status={item.status}/>
     {item.published&&<p className="study-meta">{t('Released','公布')} {item.published}</p>}
    </article>)}</div>
  </section>
  <section className="study-section" id="events">
   <h2>{t('Turn an event into a research question','從事件走向研究問題')}</h2>
   <CaseCards locale={locale}/>
  </section>
 </>;
}
export function CaseCards({locale}:{locale:string}){const t=words(locale);return <div className="study-grid">{researchCases.map(c=><article className="study-card" key={c.id}><span className="study-status">{c.date?c.date:t('Research framework','研究框架')}</span><h3>{c.title[locale]}</h3><p>{c.fact[locale]}</p><p>{c.question[locale]}</p><div className="study-tags">{c.symbols.map(s=><a key={s} href={instrumentHref(locale,s)}>{s}</a>)}</div><a className="btn primary" href={pathHref(locale,c.id)}>{t('Research this question','研究這個問題')} →</a></article>)}</div>}
const localKey='quantpath-research-journey-v1';
const studyDraftKey=(savedId:string|null)=>savedId?`qpl-study-session:${savedId}`:'qpl-study-session';

export function StudyPage({locale}:{locale:string}){
 const t=words(locale),member=useMemberAccess(),full=member.status==='ready'&&['research','pro'].includes(member.access.plan);
 const [savedId,setSavedId]=useState(()=>{
  const id=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('saved');
  return id&&/^[a-zA-Z0-9-]{1,50}$/.test(id)?id:null;
 });
 const [restoredId,setRestoredId]=useState<string|null>(null);
 const [j,setJ]=useState<any>(()=>initialJourney()),[ready,setReady]=useState(false),[financial,setFinancial]=useState<any>(null),[quarterly,setQuarterly]=useState<any>(null),[error,setError]=useState(false),[state,setState]=useState<any>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[name,setName]=useState(''),[find,setFind]=useState('');
 const hasStocks=j.symbols.some((s:string)=>instruments.find(x=>x.symbol===s)?.type==='stock');
 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  const fromURL=journeyFromQuery(params);
  if(!params.has('saved'))try{
   const raw=sessionStorage.getItem(studyDraftKey(null));
   const draft=raw?validateJourney(JSON.parse(raw)):null;
   if(draft&&(!['case','symbols','period','benchmark'].some(key=>params.has(key))||journeyQuery(draft)===journeyQuery(fromURL))){
    setJ(draft);
    setReady(true);
    return;
   }
  }catch{}
  setJ(fromURL);
  setReady(true);
 },[]);
 useEffect(()=>{
  if(!ready || savedId&&(!full||restoredId!==savedId))return;
  try{sessionStorage.setItem(studyDraftKey(savedId),JSON.stringify(validateJourney(j)))}catch{}
 },[ready,j,savedId,full,restoredId]);
 const activeQuery=journeyQuery(j,savedId);
 useEffect(()=>{
  if(!ready || window.location.search===activeQuery)return;
  window.history.replaceState(window.history.state,'',window.location.pathname+activeQuery+window.location.hash);
  window.dispatchEvent(new Event('qpl-search-change'));
 },[ready,activeQuery]);
 useEffect(()=>{if(!ready||!hasStocks){setError(false);setFinancial(null);setQuarterly(null);return;}const ac=new AbortController();setError(false);setFinancial(null);setQuarterly(null);Promise.all([fetch(full?'/api/research-data':'/api/research-preview',{signal:ac.signal}),fetch(full?'/api/quarterly-data':'/api/quarterly-preview',{signal:ac.signal})]).then(async rs=>{if(rs.some(r=>!r.ok))throw Error();const [a,q]=await Promise.all(rs.map(r=>r.json()));setFinancial(a);setQuarterly(q)}).catch(e=>{if(e.name!=='AbortError')setError(true)});return()=>ac.abort()},[full,hasStocks,ready]);
 useEffect(()=>{if(!full){setState(null);return;}let active=true;fetch('/api/research-state',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(active)setState(d.state)}).catch(()=>{if(active)setNotice(t('Account records could not be loaded. Account saving is disabled.','帳號紀錄載入失敗，暫停帳號儲存。'))});return()=>{active=false}},[full]);
 useEffect(()=>{
  if(!full || !state || !savedId || restoredId===savedId)return;
  const item=state.saved.find((entry:any)=>entry.id===savedId);
  if(!item?.journey){setNotice(words(locale)('This saved research could not be found.','找不到這筆已保存研究。'));return;}
  let journey;
  try{journey=validateJourney(item.journey)}catch{
   setNotice(words(locale)('This saved research could not be opened.','無法開啟這筆已保存研究。'));
   return;
  }
  try{
   const raw=sessionStorage.getItem(studyDraftKey(savedId));
   if(raw)journey=validateJourney(JSON.parse(raw));
  }catch{}
  setJ(journey);
  setRestoredId(savedId);
  setNotice(words(locale)('Account research opened.','已開啟帳號研究。'));
 },[full,state,savedId,restoredId,locale]);
 useEffect(()=>{
  if(full || !restoredId)return;
  setJ(initialJourney());
  setRestoredId(null);
 },[full,restoredId]);
 const c=researchCases.find(x=>x.id===j.caseId)||researchCases[0];
 const update=(changes:any)=>setJ((v:any)=>({...v,...changes}));
 function restoreAccountJourney(item:{id:string;journey:unknown}){
  setJ(validateJourney(item.journey));
  setSavedId(item.id);
  setRestoredId(item.id);
  setNotice(t('Account research restored.','已還原帳號研究。'));
 }
 function choose(s:string){if(j.symbols.includes(s)){if(j.symbols.length>1)update({symbols:j.symbols.filter((x:string)=>x!==s)})}else if(j.symbols.length<6)update({symbols:[...j.symbols,s]});else setNotice(t('Compare up to six instruments. Remove one before adding another.','最多比較六個標的，請先移除一個。'))}
 function localSave(){try{localStorage.setItem(localKey,JSON.stringify(validateJourney(j)));setNotice(t('Draft saved in this browser only. It is not synced to your account.','草稿已保存在此瀏覽器，尚未同步至帳號。'))}catch{setNotice(t('Browser storage unavailable. Export your research instead.','瀏覽器儲存不可用，請匯出研究。'))}}
 function localLoad(){try{const raw=localStorage.getItem(localKey);if(!raw)throw Error();setJ(validateJourney(JSON.parse(raw)));setNotice(t('Browser draft restored. Figures reflect the current dataset.','已還原瀏覽器草稿；數字顯示目前資料版本。'))}catch{setNotice(t('No valid browser draft found.','未找到可用的瀏覽器草稿。'))}}
 async function accountSave(){if(!full||!state||busy||!name.trim())return;setBusy(true);try{const latest=await fetch('/api/research-state');if(!latest.ok)throw Error();const current=(await latest.json()).state;const s={id:crypto.randomUUID(),name:name.trim(),query:'',year:'latest',metrics:['revenue','netIncome','operatingCashFlow'],journey:validateJourney(j)};const r=await fetch('/api/research-state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...current,saved:[...current.saved,s]})});if(!r.ok)throw Error();const d=await r.json();setState(d.state);setSavedId(s.id);setRestoredId(s.id);setNotice(t('Research path and notes saved to your account.','研究路徑與筆記已保存至帳號。'));}catch{setNotice(t('Account save was not confirmed. Reload account records before retrying.','無法確認帳號儲存結果，重試前請重新載入帳號紀錄。'))}finally{setBusy(false)}}
 function exportResearch(){const out={version:1,exportedAt:new Date().toISOString(),locale,journey:validateJourney(j),event:{...c},dataRetrievedAt:{annual:financial?.retrievedAt??null,quarterly:quarterly?.retrievedAt??null},comparison:j.symbols.map((s:string)=>{const f=ETFS.find(x=>x.symbol===s),a=financial?.companies.find((x:any)=>x.symbol===s),q=quarterly?.companies.find((x:any)=>x.symbol===s);return {symbol:s,fund:f??null,financial:j.period==='annual'?a?.years[0]??null:j.period==='quarter'?q?.quarters[0]??null:q?.ttm??null,source:a?.source||f?.url||null}}),missing:['licensed-price-history','total-return','valuation','holdings-overlap'],note:'Latest-reported financials, not point-in-time backtest data. No investment recommendation.'};const u=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=`QuantPath-${j.caseId}-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);setNotice(t('Research exported with sources, periods and missing-data labels.','已匯出研究，包含來源、期間與缺漏標記。'))}
 return <><p className="eyebrow">QUANTPATH / CONNECTED RESEARCH</p><h1>{t('One question. A traceable research path.','一個問題，一條可追溯的研究路徑。')}</h1><p className="public-lead">{t('Review the evidence, compare exposures and record what would change your mind.','查核證據、比較曝險，記下哪些新證據會改變你的判斷。')}</p><ol className="research-flow">{[['event',t('1 · Macro event','1 · 總經事件')],['mechanism',t('2 · Industry & companies','2 · 產業與公司')],['evidence',t('3 · News & evidence','3 · 新聞與證據')],['compare',t('4 · Stocks / ETF comparison','4 · 股票／ETF 比較')],['save',t('5 · Save research','5 · 保存研究')]].map(([id,n])=><li key={id}><a href={'#'+id}>{n}</a></li>)}</ol><div role="status" aria-live="polite">{notice}</div>
 <section id="event" className="study-section"><p className="eyebrow">01 / CONTEXT</p><h2>{t('Choose your research question','選擇研究問題')}</h2><div className="study-controls"><label>{t('Event or framework','事件或研究框架')}<select value={j.caseId} onChange={e=>{if(j.notes&&!window.confirm(t('Switch questions? Unsaved notes will be cleared.','切換研究問題？尚未保存的筆記將清除。')))return;setJ(initialJourney(e.target.value));setNotice(t('New research question loaded. Save notes before switching questions.','已載入新的研究問題；切換問題前請先保存筆記。'))}}>{researchCases.map(x=><option key={x.id} value={x.id}>{x.title[locale]}</option>)}</select></label><a href={`/${locale}/macro/`}>{t('All macro indicators & calendar','全部總經指標與日曆')} →</a></div><article className="study-card"><h3>{c.title[locale]}</h3><p>{c.fact[locale]}</p><SourceMeta locale={locale} source={c.source} url={c.url} period={c.period} updated={REVIEWED}/></article></section>
 <section id="mechanism" className="study-section"><p className="eyebrow">02 / TRANSMISSION</p><h2>{t('How could this affect companies?','可能如何影響產業與公司？')}</h2><p className="study-note">{c.mechanism[locale]}</p><p>{c.question[locale]}</p><div className="study-grid">{c.symbols.filter(s=>instruments.find(x=>x.symbol===s)?.type==='stock').map(s=>{const x=instruments.find(x=>x.symbol===s)!;return <article className="study-card" key={s}><h3><a href={instrumentHref(locale,s)}>{s} · {x.name}</a></h3><p>{AI_SECTORS[x.sector]?.[locale]}</p><p>{x.summary[locale]}</p><a href={`/${locale}/news/?symbol=${s}`}>{t('Check company filings','查核公司申報')} →</a></article>})}</div><p className="study-meta">{t('Editorial relationships are research starting points, not confirmed causal effects or current ETF holdings.','編輯建立的關聯是研究起點，並非已確認的因果效果或當期 ETF 持股。')}</p></section>
 <section id="evidence" className="study-section"><p className="eyebrow">03 / EVIDENCE</p><h2>{t('Check the event before interpreting attention','先查事件，再解讀關注度')}</h2><p><a href={c.url} target="_blank" rel="noreferrer">{c.source} · {t('Read the original source','閱讀原始來源')} ↗</a></p><div className="study-grid">{[[t('Official news & filings','官方新聞與申報'),t('Dated official releases and deduplicated SEC filings. Source mix reflects our coverage, not the whole media market.','具日期官方發布及去重 SEC 申報；來源分布僅代表本站範圍，不代表全部媒體。')],[t('Social interactions','社群互動'),t('Not connected. No likes, shares or discussion counts are inferred from filing volume.','尚未接入；不從申報數量推估按讚、分享或討論數。')],[t('Sentiment','情緒'),t('Not measured. Article volume and price direction are not sentiment scores.','尚未測量；文章數量與漲跌方向不是情緒分數。')]].map(([h,p])=><article className="study-card" key={h}><h3>{h}</h3><p>{p}</p></article>)}</div><p><a href={`/${locale}/news/`}>{t('Open news & source distribution','開啟新聞與來源分布')} →</a></p></section>
 <section id="compare" className="study-section"><p className="eyebrow">04 / COMPARE</p><h2>{t('Compare data, exposure and risk','比較資料、曝險與風險')}</h2><p>{t('Up to six instruments. Stock operating results and ETF exposure have separate tables because they measure different things.','最多六個標的。公司營運結果與 ETF 曝險分表呈現，保留不同資料的意義。')}</p><div className="study-controls"><label>{t('Add an instrument','加入標的')}<input value={find} onChange={e=>setFind(e.target.value)} placeholder={t('Symbol or company','代號或公司名稱')} maxLength={80}/></label><label>{t('Financial period','財務期間')}<select value={j.period} onChange={e=>update({period:e.target.value})}><option value="ttm">{t('Trailing twelve months','近十二個月 TTM')}</option><option value="quarter">{t('Latest quarter','最近季度')}</option><option value="annual">{t('Latest annual','最近年度')}</option></select></label><label>{t('Return benchmark to investigate','待研究的報酬基準')}<select value={j.benchmark} onChange={e=>update({benchmark:e.target.value})}>{ETFS.map(f=><option key={f.symbol}>{f.symbol}</option>)}</select></label></div><div className="study-tags">{j.symbols.map((s:string)=><button key={s} onClick={()=>choose(s)} aria-label={t('Remove ','移除 ')+s}>{s} ×</button>)}</div>{find&&<div className="study-tags">{instruments.filter(x=>(x.symbol+' '+x.name+' '+x.aliases).toLowerCase().includes(find.toLowerCase())).slice(0,12).map(x=><button key={x.symbol} aria-pressed={j.symbols.includes(x.symbol)} onClick={()=>choose(x.symbol)}>{x.symbol} · {x.name}</button>)}</div>}
 {!full&&j.symbols.some((s:string)=>instruments.find(x=>x.symbol===s)?.type==='stock')&&<p className="study-note">{t('Public financial preview: NVDA. All fund profiles are public here; other company figures and account saving require Research / Pro. Browser drafts and exports remain available.','財務公開預覽：NVDA。本頁基金資料皆公開；其他公司數字及帳號儲存需 Research／Pro。可使用瀏覽器草稿與匯出。')} <a href={loginHref(locale,`/${locale}/study/`,activeQuery)}>{t('Sign in and return here','登入後回到此研究')} →</a></p>}
 {error&&<p role="alert">{t('Financial data unavailable. No replacement figures are used. Reload to retry.','財務資料載入失敗，不填入替代數字。請重新整理重試。')}</p>}
 {j.symbols.some((s:string)=>instruments.find(x=>x.symbol===s)?.type==='stock')?<><div className="study-table" tabIndex={0} aria-label={t('Company comparison table','公司比較表')}><table><thead><tr>{[t('Company / period','公司／期間'),t('Revenue','營收'),t('Gross margin','毛利率'),t('Net income','淨利'),t('Operating cash flow','營業現金流'),t('Capex','資本支出')].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{j.symbols.filter((s:string)=>instruments.find(x=>x.symbol===s)?.type==='stock').map((s:string)=>{const a=financial?.companies.find((x:any)=>x.symbol===s),q=quarterly?.companies.find((x:any)=>x.symbol===s),r=j.period==='annual'?a?.years[0]:j.period==='quarter'?q?.quarters[0]:q?.ttm;const fmt=(k:string)=>r?.[k]?.value==null?'—':new Intl.NumberFormat(locale==='en'?'en-US':'zh-TW',{maximumFractionDigits:2}).format(r[k].value/1e9);return <tr key={s}><th><a href={instrumentHref(locale,s)}>{s}</a><small>{r?`${r.start} → ${r.end}`:!full&&s!=='NVDA'?t('Research / Pro required','需 Research／Pro'):error?t('Unavailable','無法取得'):financial?t('Period missing','期間缺漏'):t('Loading…','載入中…')}</small></th><td>{fmt('revenue')}</td><td>{r?.grossProfit&&r?.revenue?.value>0?(100*r.grossProfit.value/r.revenue.value).toFixed(2)+'%':'—'}</td><td>{fmt('netIncome')}</td><td>{fmt('operatingCashFlow')}</td><td>{fmt('capitalExpenditure')}</td></tr>})}</tbody></table></div><p className="study-meta">{t('Amounts: USD billions. Latest reported values, including restatements; not point-in-time data. TTM = four consecutive quarters. — means unavailable or access required, not zero.','金額：十億美元。目前可取得的申報值，包含重編；不是當時已知資料。TTM＝四個連續季度。— 代表缺漏或需資格，不是零。')}<br/>{t('Annual retrieved / quarterly retrieved','年度擷取／季度擷取')}: {financial?.retrievedAt||'—'} / {quarterly?.retrievedAt||'—'}</p>
 <details className="study-card"><summary>{t('Verify reporting periods, derivations and original filings','核對期間、推算方式與原始申報')}</summary>{j.symbols.map((s:string)=>{const q=quarterly?.companies.find((x:any)=>x.symbol===s);return q&&<section key={s}><h3>{s}</h3>{q.quarters.slice(0,4).map((r:any)=><p className="study-meta" key={r.end}>{r.start} → {r.end} · {Object.entries(r).filter(([k,v])=>!['start','end'].includes(k)&&v).map(([k,f]:any)=><span key={k}>{k}: {f.method==='difference'?t('YTD difference','累計差額'):t('reported','直接申報')} {(f.inputs||[f]).map((v:any,i:number)=><a key={i} href={filingURL(q.cik,v.accession)} target="_blank" rel="noreferrer">{v.filed} ↗ </a>)} · </span>)}</p>)}</section>})}</details></>:<p className="study-note">{t('This selection contains funds only. Compare their exposure, fee definitions and risks below.','目前清單僅包含基金，請在下方比較投資範圍、費用定義及風險。')}</p>}
 <h3>{t('ETF / trust exposure and costs','ETF／信託曝險與費用')}</h3><div className="study-grid">{j.symbols.map((s:string)=>ETFS.find(f=>f.symbol===s)).filter(Boolean).map((f:any)=><article className="study-card" key={f.symbol}><h3><a href={instrumentHref(locale,f.symbol)}>{f.symbol}</a></h3><p>{f.scope[locale]}</p><p>{t('Benchmark','追蹤基準')}: {f.benchmark}<br/>{t('Trading currency','交易幣別')}: {f.currency}</p><p>{t('Expense ratio','費用率')}: <strong>{f.expense===null?'—':f.expense.toFixed(2)+'%'}</strong></p><p className="study-meta">{f.feeNote[locale]}</p><p>{f.risk[locale]}</p><SourceMeta locale={locale} source={t('Issuer','發行機構')} url={f.url} period={t('Current prospectus at review','核對時公開說明書')} updated={f.reviewed}/></article>)}</div><div className="study-note"><strong>{t('Price, valuation and total-return comparison: unavailable','價格、估值與總報酬比較：尚未可用')}</strong><p>{t('Licensed price history, dividends, splits and aligned trading days are not connected. P/E, excess return versus '+j.benchmark+', drawdown and holdings overlap remain unavailable. Selecting a benchmark does not calculate performance.','尚未接入具展示授權的歷史行情、股息、拆股及對齊交易日；本益比、相對 '+j.benchmark+' 超額報酬、回撤及持股重疊均無法計算。選取基準不代表已計算績效。')}</p><p>{c.risk[locale]}</p></div></section>
 <section id="save" className="study-section"><p className="eyebrow">05 / YOUR JUDGMENT</p><h2>{t('Record and save your research','記錄並保存研究')}</h2><label htmlFor="research-notes">{t('Your thesis, contrary evidence and next check','你的假設、反向證據與下一次核對事項')}</label><textarea id="research-notes" className="study-notes" maxLength={2500} value={j.notes} onChange={e=>update({notes:e.target.value})} placeholder={t('What did I learn? What is missing? What would change my judgment?','我得到哪些證據？還缺什麼？什麼情況會改變我的判斷？')}/><p className="study-meta">{j.notes.length} / 2500 · {t('Work in progress is kept in this tab, including across language changes. Save or export to keep a copy beyond the tab.','目前工作暫存於此分頁，切換語言也會保留；按儲存或匯出可在關閉分頁後保留副本。')}</p><div className="study-controls"><button className="btn" onClick={localSave}>{t('Save browser draft','保存瀏覽器草稿')}</button><button className="btn" onClick={localLoad}>{t('Restore browser draft','還原瀏覽器草稿')}</button><button className="btn" onClick={()=>{try{localStorage.removeItem(localKey);setNotice(t('Browser draft removed.','瀏覽器草稿已移除。'))}catch{setNotice(t('Could not clear browser storage.','無法清除瀏覽器儲存。'))}}}>{t('Delete browser draft','刪除瀏覽器草稿')}</button><button className="btn" onClick={exportResearch}>{t('Export research JSON','匯出研究 JSON')}</button></div>{full?<><div className="study-controls"><label>{t('Research name','研究名稱')}<input value={name} maxLength={80} onChange={e=>setName(e.target.value)}/></label><button className="btn primary" disabled={!state||busy||!name.trim()||state.saved.length>=PLANS[member.access.plan].saved} onClick={accountSave}>{t('Save to my account','保存到我的帳號')}</button><span>{state?.saved.length??'—'} / {PLANS[member.access.plan].saved}</span></div>{state?.saved.filter((s:any)=>s.journey).map((s:any)=><div className="study-saved" key={s.id}><strong>{s.name}</strong><button className="btn" onClick={()=>restoreAccountJourney(s)}>{t('Restore','還原')}</button></div>)}</>:<p>{t('Account sync requires effective Research / Pro access.','帳號同步需有效 Research／Pro 資格。')} <a href={loginHref(locale,`/${locale}/study/`,activeQuery)}>{t('Sign in','登入')}</a></p>}</section></>
}
export function FundProfile({locale,symbol}:{locale:string;symbol:string}){const t=words(locale),f=ETFS.find(x=>x.symbol===symbol);if(!f)return null;return <section className="study-section"><h2>{t('Fund exposure, costs and risks','基金曝險、費用與風險')}</h2><div className="study-grid"><article className="study-card"><h3>{f.name}</h3><p>{f.scope[locale]}</p><p>{t('Listing / trading currency','上市市場／交易幣別')}: {f.market} / {f.currency}</p><p>{t('Benchmark','追蹤基準')}: {f.benchmark}</p><p>{t('Expense ratio','費用率')}: {f.expense===null?'—':f.expense.toFixed(2)+'%'}</p><p>{f.feeNote[locale]}</p><SourceMeta locale={locale} source={t('Issuer','發行機構')} url={f.url} period={t('Prospectus at review','核對時公開說明書')} updated={f.reviewed}/></article><article className="study-card"><h3>{t('What to compare next','下一步比較什麼')}</h3><p>{f.risk[locale]}</p><p>{t('Holdings weights, overlap, market prices, dividends and total returns are not connected.','持股權重、重疊度、市價、股息及總報酬尚未接入。')}</p><a className="btn primary" href={`/${locale}/study/?case=${f.currency==='TWD'?'taiwan-inflation':'inflation'}&symbols=${symbol==='IVV'?'IVV,ITOT':symbol+',IVV'}&period=ttm&benchmark=IVV`}>{t('Add to a research comparison','帶入研究比較')} →</a></article></div></section>}
