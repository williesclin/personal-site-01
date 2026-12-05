'use client';
import {PortfolioDashboard} from './portfolio-workspace';
import {useEffect,useId,useState,type ReactNode} from 'react';
import {findInstrument} from './instrument-catalog.mjs';
import {PLANS} from './membership.mjs';
import {useMemberAccess} from './use-member-access';
import {workspaceText} from './workspace-i18n.mjs';
import {memberPublicHref,workspaceHref} from './workspace-locale.mjs';
import {memberPortfolioText} from './member-portfolio-copy.mjs';
import {ActionDecisionCenter} from './action-decision';
import {MemberNewsCoverage} from './member-news-coverage';
import {createResearchStateClient} from './research-state-client.mjs';

type DashboardTemplate='overview'|'portfolio'|'research';
type ResearchState=Awaited<ReturnType<ReturnType<typeof createResearchStateClient>['load']>>;
const DASHBOARD_TEMPLATE_KEY='qpl-dashboard-template-v1';
const dashboardTemplates:DashboardTemplate[]=['overview','portfolio','research'];

function DashboardTemplatePicker({locale,value,onChange}:{locale:string;value:DashboardTemplate;onChange:(value:DashboardTemplate)=>void}){
 const zh=locale==='zh-hant',t=(en:string,zhText:string)=>zh?zhText:en;
 const radioName=useId();
 const choices=[
  {id:'overview' as const,title:t('Overview','總覽型'),desc:t('Research tools and saved work appear below your portfolio summary.','在投資組合概況下查看研究工具與已保存研究。')},
  {id:'portfolio' as const,title:t('Portfolio','投資型'),desc:t('Membership and data coverage appear below your portfolio summary.','在投資組合概況下優先查看會員與資料覆蓋。')},
  {id:'research' as const,title:t('Research','研究型'),desc:t('Saved work, evidence and research coverage come first.','優先查看已保存研究、證據與資料覆蓋。')}
 ];
 return <section className="dashboard-template-picker" aria-label={t('Dashboard layout','投資總覽版面')}>
  <div className="template-picker-copy"><strong>{t('Choose your dashboard layout','選擇投資總覽版面')}</strong><small>{t('Your choice is saved in this browser.','此瀏覽器會保留你的選擇。')}</small></div>
  <fieldset className="template-options">
   <legend className="sr-only">{t('Dashboard layout','投資總覽版面')}</legend>
   {choices.map(choice=><label key={choice.id} className={'template-option '+(value===choice.id?'active':'')}><input className="sr-only" type="radio" name={radioName} value={choice.id} checked={value===choice.id} onChange={()=>onChange(choice.id)}/><strong>{choice.title}</strong><small>{choice.desc}</small></label>)}
  </fieldset>
 </section>;
}

function DashboardGrid({className='',children}:{className?:string;children:ReactNode}){return <div className={'dashboard-layout-grid '+className}>{children}</div>}

export function WorkspaceOverview({locale,mode,isAdmin=false,go,budget,onBudget}:{locale:string;mode:string;isAdmin?:boolean;budget:number;onBudget:()=>void;go:(v:any)=>void}){
 const t=(k:string)=>workspaceText(locale,k),copy=(en:string,zh:string)=>memberPortfolioText(locale,en,zh);
 const member=useMemberAccess(mode==='member'),access=mode==='demo'?{plan:'demo',limits:{watch:0,saved:0},periodEnd:null}:member.access;
 const [status,setStatus]=useState<any>(null),[statusError,setStatusError]=useState(false),[statusAttempt,setStatusAttempt]=useState(0);
 const [researchState,setResearchState]=useState<ResearchState|null>(null),[researchError,setResearchError]=useState(false),[researchAttempt,setResearchAttempt]=useState(0);
 const [template,setTemplate]=useState<DashboardTemplate>('overview');
 const full=['research','pro'].includes(access?.plan);
 const limits=full?(access?.limits||PLANS[access.plan]):null;
 const watchlist=researchState?.watchlist??[];
 const saved=researchState?.saved??[];
 const savedHref=(item:ResearchState['saved'][number])=>{
  const params=new URLSearchParams({saved:item.id});
  return item.journey?`${memberPublicHref(locale,'/study/')}?${params}`:workspaceHref(locale,'equities',params);
 };
 const date=(s:string)=>new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Taipei'}).format(new Date(s));
 const planLabel=access?.plan==='pro'?'Pro':access?.plan==='research'?'Research':access?.plan==='free'?'Free':access?.plan==='demo'?copy('Demo','示範'):member.status==='error'?t('status.unknown'):t('status.loading');
 const coverageCount=watchlist.filter(symbol=>!!findInstrument(symbol)).length;

 useEffect(()=>{try{const stored=localStorage.getItem(DASHBOARD_TEMPLATE_KEY) as DashboardTemplate|null;if(stored&&dashboardTemplates.includes(stored))setTemplate(stored)}catch{}},[]);
 function changeTemplate(next:DashboardTemplate){setTemplate(next);try{localStorage.setItem(DASHBOARD_TEMPLATE_KEY,next)}catch{}}
 useEffect(()=>{let live=true;setStatusError(false);setStatus(null);fetch('/api/data-status').then(r=>{if(!r.ok)throw Error();return r.json()}).then(s=>{if(live)setStatus(s)}).catch(()=>{if(live)setStatusError(true)});return()=>{live=false}},[statusAttempt]);
 useEffect(()=>{let live=true;setResearchError(false);setResearchState(null);if(full)createResearchStateClient().load().then(state=>{if(live)setResearchState(state)}).catch(()=>{if(live)setResearchError(true)});return()=>{live=false}},[full,researchAttempt]);

 const summary=<div className="stats-grid investment-summary" aria-label={copy('Investment dashboard summary','投資工作台摘要')}>
  <div className="stat-card highlight"><div className="stat-head">{copy('Membership','會員方案')}<span className="dashboard-status-dot"/></div><div className="stat-value">{planLabel}</div><div className="stat-foot">{access?.periodEnd?copy('Active through ','有效至 ')+date(access.periodEnd):copy('Current access level','目前可用權益')}</div></div>
  <div className="stat-card"><div className="stat-head">{copy('Research watchlist','研究追蹤清單')}</div><div className="stat-value">{full?(researchState?watchlist.length:'—'):'—'}{limits&&<small> / {limits.watch}</small>}</div><div className="stat-foot">{researchError?copy('Could not load account research','帳號研究資料讀取失敗'):copy('Symbols saved in Stocks & ETFs research','在「股票與 ETF」研究工具中收藏的標的')}</div></div>
  <div className="stat-card"><div className="stat-head">{copy('Saved research','已保存研究')}</div><div className="stat-value">{full?(researchState?saved.length:'—'):'—'}{limits&&<small> / {limits.saved}</small>}</div><div className="stat-foot">{copy('Reusable company / ETF research conditions','可重複使用的公司／ETF 研究條件')}</div></div>
  <div className="stat-card"><div className="stat-head">{copy('Coverage','研究覆蓋')}</div><div className="stat-value">{researchState?coverageCount:'—'}{researchState&&<small> / {watchlist.length}</small>}</div><div className="stat-foot">{copy('Selected symbols currently covered by QuantPath','你的標的中目前已納入 QuantPath 的數量')}</div></div>
 </div>;

 const portfolioPanel=<section className="panel panel-body portfolio-status-card dashboard-card-portfolio">
  <h2>{copy('Research tools','理財研究工具')}</h2>
  <div className="portfolio-readiness">{[
   ['research','Stocks & ETFs','股票與 ETF'], ['study','Compare & save','比較與保存'], ['macro','Macro & calendar','總經與日曆'], ['news','News & filings','新聞與申報'], ['markets','Gold & FX','黃金與外匯'], ['digital','Digital assets','數位資產'], ['coverage','Data coverage','資料範圍']
  ].map(([path,en,zh])=><p key={path}><a href={memberPublicHref(locale,`/${path}/`)}>{copy(en,zh)}</a> <span aria-hidden="true">↗</span></p>)}</div>
 </section>;

 const savedPanel=<section className="panel panel-body dashboard-card-saved">
  <h2>{copy('Continue where you left off','接續上次的研究')}</h2>
  {full&&saved.length?<div className="saved-dashboard-list">{saved.slice(-4).reverse().map(item=><a className="saved-dashboard-item" key={item.id} href={savedHref(item)}><span><strong>{item.name}</strong><small>{item.journey?copy('Research path and notes','研究路徑與筆記'):[item.query||copy('Saved comparison','已保存比較'),item.year==='latest'?copy('Latest fiscal year','最近財年'):item.year].filter(Boolean).join(' · ')}</small></span><span aria-hidden="true">→</span></a>)}</div>:<p role="status">{researchError?copy('Saved research is temporarily unavailable.','已保存研究目前無法讀取。'):full&&!researchState?t('status.loading'):full?copy('Save a comparison or research path to find it here.','保存比較或研究路徑後，就能在這裡接續。'):copy('Account saving is available with Research or Pro.','Research 或 Pro 會員可將研究保存到帳號。')}</p>}
  {researchError&&<button className="btn" onClick={()=>setResearchAttempt(x=>x+1)}>{t('status.retry')}</button>}
  <button className="btn" onClick={()=>go('equities')}>{copy('Open research tools','開啟研究工具')}</button>
 </section>;

 const membershipPanel=<section className="panel panel-body membership-dashboard-card dashboard-card-membership">
  <span className="eyebrow">{copy('MEMBERSHIP','會員')}</span><h2>{planLabel}</h2><p>{copy('Your access controls research depth and account-saving limits. It does not create missing market data.','會員權益決定研究深度與帳號儲存上限，不會補出不存在的市場資料。')}</p>
  {access?.periodEnd&&<p><strong>{copy('Access through','權益有效至')}</strong><br/>{date(access.periodEnd)} · Asia/Taipei</p>}
  {limits&&<div className="membership-mini-usage"><span>{copy('Watchlist','觀察標的')} {researchState?watchlist.length:'—'} / {limits.watch}</span><span>{copy('Saved research','保存研究')} {researchState?saved.length:'—'} / {limits.saved}</span></div>}
  <p className="small muted">{t('status.sales')}</p><button className="btn" onClick={()=>go('account')}>{copy('Membership details','會員詳情')}</button>
 </section>;

 const dataPanel=<section className="panel panel-body dashboard-card-data">
  <span className="eyebrow">{copy('DATA STATUS','資料狀態')}</span><h2>{copy('Freshness & evidence','資料新鮮度與證據')}</h2><p>{t('overview.sourceHint')}</p>
  {status?<dl className="source-status"><dt>{t('workspace.equities')}</dt><dd>{status.equities.companies} · {date(status.equities.retrievedAt)}</dd>{status.research&&<><dt>{t('overview.filingObservations')}</dt><dd>{status.research.filingObservations} · {status.research.observedIssuers} {t('overview.observedIssuers')}</dd><dt>{t('overview.news')}</dt><dd>{status.research.newsStatus==='connected'?t('overview.ready'):t('overview.rightsReview')}</dd><dt>{t('overview.aiSignals')}</dt><dd>{status.research.ai.releaseAllowed?t('overview.ready'):t('overview.blocked')}</dd></>}</dl>:<div role="status">{statusError?copy('Source status could not be loaded.','資料來源狀態無法讀取。'):t('status.loading')}{statusError&&<button className="btn" onClick={()=>setStatusAttempt(x=>x+1)}>{t('status.retry')}</button>}</div>}
 </section>;

 const lotteryPanel=<section className="panel panel-body lottery-secondary-card dashboard-card-lottery">
  <span className="eyebrow">{copy('SEPARATE WORKSPACE','獨立工具區')}</span><h2>{t('workspace.lottery')}</h2><p>{t('overview.lotterySub')}</p><button className="text-link" onClick={onBudget}>{copy('Entertainment budget','娛樂預算')} · {new Intl.NumberFormat(locale==='en'?'en-US':'zh-TW',{style:'currency',currency:'TWD',maximumFractionDigits:0}).format(budget)}</button><div className="actions"><button className="btn" onClick={()=>go('analysis')}>{t('workspace.analysis')}</button><button className="btn" onClick={()=>go('records')}>{t('overview.records')}</button></div>
 </section>;

 return <div className={'investment-dashboard template-'+template}>
  {mode!=='member'&&<div className="page-heading investment-heading">
   <h1>{mode==='demo'?copy('Investment dashboard demo','投資總覽示範'):copy('My investment dashboard','我的投資總覽')}</h1>
  </div>}

  {mode==='demo'&&<div className="portfolio-message portfolio-demo-cta"><p>{copy('You are viewing the demo. Sign in to see your own holdings.','你正在看示範工作台。登入後可查看自己的持倉。')}</p><button className="btn primary" onClick={()=>go('login')}>{copy('Sign in to my dashboard','登入我的投資總覽')}</button></div>}

  {(mode==='member'||mode==='demo')&&<PortfolioDashboard key={mode} locale={locale} demo={mode==='demo'}/>}
  {mode==='member'&&<MemberNewsCoverage locale={locale}/>}
  <details className="panel panel-body portfolio-models"><summary>{copy('Layout and account coverage','版面與帳號研究覆蓋')}</summary>
   <DashboardTemplatePicker locale={locale} value={template} onChange={changeTemplate}/>
   {summary}
  </details>

  <details className="panel panel-body portfolio-models outlook-secondary"><summary>{copy('Research tools and saved work','研究工具與已存項目')}</summary>
  {template==='overview'&&<>
   <DashboardGrid className="overview-secondary-grid">{portfolioPanel}{savedPanel}{dataPanel}{membershipPanel}{lotteryPanel}</DashboardGrid>
  </>}

  {template==='portfolio'&&<>
   <DashboardGrid className="portfolio-secondary-grid">{membershipPanel}{dataPanel}{portfolioPanel}{savedPanel}{lotteryPanel}</DashboardGrid>
  </>}

  {template==='research'&&<>
   <DashboardGrid className="research-main-grid">{savedPanel}{dataPanel}</DashboardGrid>
   <DashboardGrid className="research-secondary-grid">{membershipPanel}{portfolioPanel}{lotteryPanel}</DashboardGrid>
  </>}
  {mode==='member'&&(full||isAdmin)&&<details className="portfolio-models"><summary>{copy('Watchlist model research','觀察清單模型研究')}</summary><ActionDecisionCenter locale={locale} go={go}/></details>}
  </details>
 </div>;
}

export function LiveDataStatus({locale}:{locale:string}){
 const t=(k:string)=>workspaceText(locale,k);const [data,setData]=useState<any>(null),[error,setError]=useState(false);
 useEffect(()=>{fetch('/api/data-status').then(r=>{if(!r.ok)throw Error();return r.json()}).then(setData).catch(()=>setError(true))},[]);
 return <section className="panel panel-body"><h2>{t('overview.sources')}</h2><p>{t('overview.sourceHint')}</p>{data?<><p>{t('workspace.equities')}: {data.equities.companies} · {data.equities.retrievedAt}</p>{data.lottery.map((d:any)=><p key={d.game}>{d.game}: {d.count} · {d.coverageEnd} · {d.retrievedAt}</p>)}</>:<p>{t(error?'status.unknown':'status.loading')}</p>}</section>;
}
