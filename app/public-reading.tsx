import React, {useEffect,useState} from 'react';
import {articles, categories} from './public-content.mjs';
import {publicContentHref,publicContentLocale} from './public-language-coverage.mjs';
import {publicWords} from './public-locale-copy.mjs';
import {basePublicLocale} from './public-locales.mjs';
import {RecoveryReadinessCard} from './recovery-readiness-card';
import {PublicLinkLanguage} from './public-link-language';
import {researchLocaleTags} from './research-edition-public.mjs';
import {workspaceHref} from './workspace-locale.mjs';
import './public-reading.css';

const translate = (locale:string) => (en:string, zh:string) => locale === 'zh-hant' ? zh : en;
const pageHref = (locale:string, page:string) => `/${locale}/${page}/`;
type Guide = (typeof articles)[number];

const guideTopics: Record<string, {tone:string; facts:[string, string, string, string][]}> = {
 'biotech-etf-comparison': {
  tone:'biotech',
  facts:[
   ['XBI','XBI','S&P Biotechnology Select Industry Index','S&P Biotechnology Select Industry Index'],
   ['IBB','IBB','NYSE Biotechnology Index','NYSE Biotechnology Index'],
   ['Compare on one date','用同一天比較','Add the top 10 weights and check shared holdings.','加總前十大權重，再核對共同持股。'],
  ],
 },
 'crypto-spot-etp-basics': {
  tone:'crypto',
  facts:[
   ['Direct ownership','直接持有','BTC or ETH → wallet or trading platform','BTC 或 ETH → 錢包或交易平台'],
   ['Spot ETP','現貨 ETP','Product shares → underlying asset held by the product','商品份額 → 由商品持有底層資產'],
   ['Check the prospectus','核對公開說明書','Confirm custody, fees and how the product tracks the asset.','核對託管、費用及商品追蹤底層資產的方式。'],
  ],
 },
 'stock-etf-research': {
  tone:'funds',
  facts:[
   ['Financial period','財報期間','Distinguish annual, quarterly and trailing twelve months.','分清年度、季度與近十二個月。'],
   ['ETF costs','ETF 成本','Check the expense ratio, date and currency.','核對費用率、資料日期與幣別。'],
   ['Open the source','查閱原始資料','Keep the filing or issuer reference for each figure.','保留每個數值所對應的申報或發行商來源。'],
  ],
 },
 'independent-draws': {
  tone:'practice',
  facts:[
   ['Past draws','歷史開獎','Count outcomes in a defined observation window.','在指定觀察期間內統計開獎結果。'],
   ['Next draw','下一期開獎','Under independence, past outcomes leave the next draw’s probabilities unchanged.','在獨立開獎的假設下，歷史結果不改變下一期機率。'],
  ],
 },
 'budget-before-results': {
  tone:'practice',
  facts:[
   ['Before a draw','開獎前','Record your budget and actual outlay.','記錄預算及實際支出。'],
   ['After a draw','開獎後','Record prizes and compare them with cumulative costs.','記錄獎金，並和累計支出比較。'],
  ],
 },
 'compare-models-fairly': {
  tone:'practice',
  facts:[
   ['Freeze the setup','固定評估設定','Use the same data, baseline and budget.','採用相同資料、基準與預算。'],
   ['Evaluate held-out data','評估保留資料','Keep training separate from evaluation.','將訓練與評估資料分開。'],
   ['Save the evidence','保存證據','Record versions, assumptions and limitations.','記錄版本、假設與限制。'],
  ],
 },
 'sports-research': {
  tone:'practice',
  facts:[
   ['Assumptions','假設','State the scenario inputs and their limits.','列出情境輸入與適用限制。'],
   ['Calculation','計算','Compare outputs under the same assumptions.','以相同假設比較輸出。'],
   ['Validation','驗證','Assess real-world performance separately when evidence is available.','取得實證資料後，另行評估真實表現。'],
  ],
 },
};

const featuredGuides = ['stock-etf-research','biotech-etf-comparison','crypto-spot-etp-basics'];

function currentGuideFilters() {
 const params=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
 const topic=params.get('topic');
 return {query:(params.get('q')??'').slice(0,120),category:topic&&Object.hasOwn(categories,topic)?topic:'all'};
}

function GuideFacts({guide, locale, compact=false}:{guide:Guide; locale:string; compact?:boolean}) {
 const visual=guideTopics[guide.id];
 const t=publicWords(locale);
 if (!visual) return null;
 return <dl className={`guide-facts guide-facts--${visual.tone}${compact?' guide-facts--compact':''}`}>
  {visual.facts.slice(0,compact?2:undefined).map(([label, labelZh, description, descriptionZh]) => <div key={label}>
   <dt>{t(label,labelZh)}</dt><dd>{t(description,descriptionZh)}</dd>
  </div>)}
 </dl>;
}

export function GuideLibrary({locale}:{locale:string}) {
 const t=publicWords(locale);
 const [{query,category},setFilters]=useState(currentGuideFilters);
 useEffect(()=>{
  const read=()=>setFilters(currentGuideFilters());
  window.addEventListener('popstate',read);
  return ()=>window.removeEventListener('popstate',read);
 },[]);
 function updateFilters(query:string,category:string){
  setFilters({query,category});
  const url=new URL(window.location.href);
  if(query.trim())url.searchParams.set('q',query.trim());else url.searchParams.delete('q');
  if(category==='all')url.searchParams.delete('topic');else url.searchParams.set('topic',category);
  window.history.replaceState(window.history.state,'',url);
  window.dispatchEvent(new Event('qpl-search-change'));
 }
 const categoryLabel=(key:string)=>t(categories[key].en,categories[key]['zh-hant']);
 const list=articles.map(guide=>{
  const path=`/library/${guide.id}/`;
  const language=publicContentLocale(locale,path);
  const {title,summary}=guide[language];
  return {guide,language,href:publicContentHref(locale,path),title,summary};
 }).filter(({guide,title,summary})=>(category==='all'||guide.category===category)&&
  [title,summary,guide.id,categoryLabel(guide.category)].join(' ').normalize('NFKC').toLowerCase()
   .includes(query.normalize('NFKC').trim().toLowerCase()));
 const atDefault=category==='all'&&!query.trim();
 const featured=atDefault?featuredGuides.flatMap(id=>list.filter(({guide})=>guide.id===id)):[];
 const remaining=list.filter(guide=>!featured.includes(guide));
 const heading=({href,language,title}:typeof list[number])=><h2>
  <a href={href} hrefLang={researchLocaleTags[language]} lang={researchLocaleTags[language]}>{title}</a>
  <PublicLinkLanguage locale={locale} language={language}/>
 </h2>;
 return <div className="guide-library">
  <p className="public-lead">{t('Find a guide to interpreting financials, comparing ETFs or checking research evidence.','查閱讀懂財報、比較 ETF 或核對研究證據的方法。')}</p>
  <div className="public-search">
   <label>{t('Search guides','搜尋指南')}<input type="search" maxLength={120} value={query} onChange={event=>updateFilters(event.target.value,category)} placeholder={t('Try ETF, fees or models','搜尋 ETF、費用或模型')}/></label>
   <label>{t('Topic','主題')}<select value={category} onChange={event=>updateFilters(query,event.target.value)}>
    <option value="all">{t('All topics','所有主題')}</option>
    {Object.keys(categories).map(key=><option value={key} key={key}>{categoryLabel(key)}</option>)}
   </select></label>
  </div>
  <p className="reading-count" role="status">{t(list.length===1?'{count} guide':'{count} guides','{count} 篇指南').replace('{count}',String(list.length))}</p>
  {!!featured.length&&<div className="guide-featured-grid">{featured.map(card=><article key={card.guide.id} className="guide-feature">
   <GuideFacts guide={card.guide} locale={locale} compact/>
   <div>{heading(card)}<p lang={researchLocaleTags[card.language]}>{card.summary}</p></div>
  </article>)}</div>}
  {!!remaining.length&&<ul className="guide-index">{remaining.map(card=><li key={card.guide.id}>
   <div>{heading(card)}<p lang={researchLocaleTags[card.language]}>{card.summary}</p></div>
   <span>{categoryLabel(card.guide.category)}</span>
  </li>)}</ul>}
  {!list.length&&<div className="public-note">
   <h2>{t('No matching guides','沒有符合的指南')}</h2>
   <button className="btn" onClick={()=>updateFilters('','all')}>{t('Reset search','重設搜尋')}</button>
  </div>}
 </div>;
}

export function GuideArticle({locale,guide}:{locale:string;guide:Guide}) {
 const t=publicWords(locale);
 const base=basePublicLocale(locale);
 const content=guide[locale]??guide[base];
 return <article className="public-article guide-reading">
  <a href={publicContentHref(locale,'/library/')}>← {t('Library','知識庫')}</a>
  <p className="eyebrow">{t(categories[guide.category].en,categories[guide.category]['zh-hant'])} · {guide.market==='US-listed'?t('U.S.-listed products','美國上市商品'):t('Global concepts','全球通用概念')}</p>
  <h1>{content.title}</h1>
  <p className="public-lead">{content.summary}</p>
  <p className="public-meta">{t('Updated','更新')} <time dateTime={guide.updated}>{guide.updated}</time> · v{guide.version}</p>
  <GuideFacts guide={guide} locale={locale}/>
  {content.sections.map(([heading,body])=><section key={heading}><h2>{heading}</h2>{body.split('\n\n').map((paragraph,i)=><p key={i}>{paragraph}</p>)}</section>)}
  {!!guide.sources.length&&<section>
   <h2>{t('Further reading','延伸閱讀')}</h2>
   <ul>{guide.sources.map(source=><li key={source.url}><a href={source.url} rel="noreferrer">{t(source.label,source.label)}</a></li>)}</ul>
  </section>}
  <div className="public-actions">
   {guide.category==='investing'?<a className="btn primary" href={publicContentHref(locale,'/research/#research-preview')}>{t('Open the public research preview','開啟公開研究預覽')}</a>
    :<a className="btn" href={pageHref(locale,'tools')}>{t('Explore the tools and their limits','查看工具與使用限制')}</a>}
   {guide.id==='stock-etf-research'&&<a className="btn" href={pageHref(locale,'pricing')}>{t('Review membership availability','查看會員方案狀態')}</a>}
  </div>
 </article>;
}

export function ResearchTools({locale}:{locale:string}) {
 const t=publicWords(locale);
 const lotteryLanguage=publicContentLocale(locale,'/lottery/');
 const tasks=[
  ['research/#research-preview',t('Review financials & ETF fees','查財報與 ETF 費用'),t('Open the public NVIDIA financials and IVV fund preview.','查看公開的 NVIDIA 財報與 IVV 基金資料。')],
  ['study/',t('Compare and save research','比較與保存研究'),t('Choose the company, reporting period and comparison basis, then save the research draft.','選擇公司、財報期間與比較口徑，再保存研究草稿。')],
  ['macro/#calendar',t('Check release and dividend dates','查公告與配息日程'),t('Find dates and official sources for the U.S., Japan, Korea and Taiwan.','查看美國、日本、韓國及台灣的日期與官方來源。')],
  ['coverage/',t('Data coverage','資料範圍'),t('Check markets, sources and gaps.','確認市場、來源及缺漏。')],
 ];
 const groups=[
  [t('Research guides','研究指南'),['library','news','reports'],[t('Research library','研究圖書館'),t('News','新聞與研究'),t('Research reports','深度報告')]],
  [t('Other assets','跨資產'),['markets','digital'],[t('Gold & FX','黃金與外匯'),t('Digital assets','數位資產')]],
 ] as const;
 return <>
  <h2>{t('Frequent tasks','常用工具')}</h2>
  <div className="research-tools-grid">{tasks.map(([path,title,detail])=><a key={path} href={publicContentHref(locale,'/'+path)}>
   <h3>{title}</h3><span aria-hidden="true">↗</span><p>{detail}</p>
  </a>)}</div>
  {groups.map(([heading,paths,labels])=><section className="reading-panel" key={heading}>
   <h2>{heading}</h2>
   <div className="public-actions">{paths.map((page,index)=>{
    const path='/'+page+'/',language=publicContentLocale(locale,path);
    return <a key={page} className="btn" href={publicContentHref(locale,path)} hrefLang={researchLocaleTags[language]}>
     {labels[index]}<PublicLinkLanguage locale={locale} language={language}/>
    </a>;
   })}</div>
  </section>)}
  <section id="lottery" className="reading-panel">
   <h2>{t('Lottery results & tools','樂透開獎與工具')}</h2>
   <p>{t('Verified members can use Taiwan draw history, analysis and conditional number selection. The U.S. directory links to Powerball and Mega Millions results.','完成驗證的會員可查台灣開獎歷史、使用分析和條件選號。美國目錄可查 Powerball 與 Mega Millions 中獎結果。')}</p>
   <div className="public-actions">
    <a className="btn" href={publicContentHref(locale,'/lottery/')} hrefLang={researchLocaleTags[lotteryLanguage]}>
     {t('View lottery directory','查看彩種目錄')}<PublicLinkLanguage locale={locale} language={lotteryLanguage}/>
    </a>
    <a className="btn" href={workspaceHref(locale,'analysis')}>{t('Open lottery workspace','開啟樂透工作台')}</a>
   </div>
  </section>
  <details className="reading-disclosure">
   <summary>{t('Sports scenarios and model reports','運動情境與模型報告')}</summary>
   <p>{t('Sports scenarios use hypothetical inputs. Demo model records are synthetic.','運動情境使用假設輸入，模型報告示範使用合成資料。')}</p>
   <ul><li><a href={workspaceHref(locale,'sports')}>{t('Open sports scenarios','開啟運動情境')}</a></li>
    <li><a href={workspaceHref(locale,'lab')}>{t('Review model reports','檢視模型報告')}</a></li></ul>
  </details>
 </>;
}

export function Methodology({locale}:{locale:string}) {
 const t=publicWords(locale);
 const steps=[
  [t('Source','查來源'),t('Record the market, date, version and usage rights with the original evidence.','記錄市場、日期、版本、使用權限與原始證據。')],
  [t('Validate','驗證'),t('Check missing values and duplicates, lock the evaluation baseline and test out of sample.','檢查缺值與重複，固定評估基準，執行樣本外測試。')],
  [t('Publish','發布'),t('Show which figures were observed, the assumptions used and where the results apply.','說明哪些是觀測數字、有哪些假設、結果適用於何處。')],
  [t('Correct','更正'),t('Keep stable URLs and a version log. Synchronize corrections across published languages.','維持穩定網址與版本紀錄，同步更正已發布的各語言版本。')],
 ];
 return <>
  <p className="public-lead">{t('Follow each research result back to its source and see how it was checked.','沿著每項研究結果回查來源，確認資料如何經過驗證。')}</p>
  <ol className="method-flow">{steps.map(([title,description],index)=><li key={title}>
   <span aria-hidden="true">{index+1}</span><h2>{title}</h2><p>{description}</p>
  </li>)}</ol>
  <div className="research-tools-grid method-links">
   <a href={pageHref(locale,'coverage')}><h2>{t('Data coverage','資料範圍')}</h2><span aria-hidden="true">↗</span><p>{t('Find which sources and dates are available by market.','依市場查看可用的來源與日期。')}</p></a>
   <a href={pageHref(locale,'library/compare-models-fairly')}><h2>{t('Compare models fairly','公平比較模型')}</h2><span aria-hidden="true">↗</span><p>{t('Check baselines and where out-of-sample evidence matters.','核對基準，瞭解如何解讀樣本外證據。')}</p></a>
  </div>
  <details className="reading-disclosure">
   <summary>{t('Data recovery evidence','資料復原證據')}</summary>
   <RecoveryReadinessCard locale={locale}/>
  </details>
 </>;
}

export function AboutQuantPath({locale}:{locale:string}) {
 const t=translate(locale);
 return <>
  <p className="public-lead">{t('QuantPath Labs helps you trace company financials, ETF costs and market events back to their sources.','QuantPath Labs 協助你將財報、ETF 費用及市場事件回查到原始來源。')}</p>
  <div className="research-tools-grid">
   <a href={pageHref(locale,'coverage')}><h2>{t('Markets & data','市場與資料')}</h2><span aria-hidden="true">↗</span><p>{t('Check coverage and update dates for each source.','查各資料源的市場範圍與更新日期。')}</p></a>
   <a href={pageHref(locale,'methodology')}><h2>{t('Research standards','研究方法')}</h2><span aria-hidden="true">↗</span><p>{t('See how we document evidence, evaluate assumptions and issue corrections.','了解證據紀錄、假設驗證及更正方式。')}</p></a>
   <a href="#analytics-preferences"><h2>{t('Analytics preferences','分析偏好')}</h2><span aria-hidden="true">↓</span><p>{t('Review or change your optional analytics choice.','查看或變更選用的網站分析設定。')}</p></a>
  </div>
  <section className="reading-panel">
   <h2>{t('Access and scope','使用資格與範圍')}</h2>
   <p>{t('The library lists available languages for each guide. Verified members can also open the Taiwan lottery workspace and U.S. winning-number history. Research and educational tools do not guarantee outcomes.','知識庫會標示每篇指南可用的語言。完成驗證的會員另可使用台灣樂透工作台及美國中獎號碼歷史。研究與教學工具不保證結果。')}</p>
   <a href={pageHref(locale,'pricing')}>{t('See membership availability','查看會員功能與資格')} →</a>
  </section>
 </>;
}
