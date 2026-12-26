import {ARTICLE_ARCHIVE_ASSET_ROOT,articleArchiveAsset} from '../app/article-archive-public.mjs';
import quarterly from '../data/quarterly.json';
import {stockDataCoverage} from '../app/stock-data-coverage.mjs';
import macroSeries from '../data/macro-series.json';
import marketContext from '../data/market-context.json';
import digitalAssets from '../data/digital-assets.json';
import {newsQuery,safeSECLink} from '../app/news-engine.mjs';
import {normalizeNewsFollowSymbol} from '../app/public-news-follows.mjs';
import {BILLING_ENABLED,membershipView,validateResearchState} from '../app/membership.mjs';
import membershipReleaseGate from '../data/membership-release-gate.json';
import {publicMembershipReleaseStatus} from '../app/membership-release-gate.mjs';
import recoveryReadinessManifest from '../data/recovery-readiness.json';
import {publicRecoveryReadiness} from '../app/recovery-readiness.mjs';
import {attachPortfolioQuotes,portfolioDate,portfolioKey,portfolioLimit,portfolioQuoteStart,positionInstrument,validatePosition,validatePositionKey,validPortfolioDate} from '../app/portfolio.mjs';
import {watchMarket} from '../app/portfolio-price-plan.mjs';
import {officialPortfolioNews,portfolioEvidence,publicModelEvidence} from '../app/portfolio-evidence.mjs';
import {cachedPortfolioModel,configuredPortfolioModel,memberPortfolioModel,requestMemberPortfolioReview} from './portfolio-ai.mjs';
import {openPortfolioApiKey,portfolioKeyEncryptionReady,sealPortfolioApiKey,validPortfolioApiKey} from './portfolio-credentials.mjs';
import {ETFS} from '../app/etf-catalog.mjs';
import {findInstrument} from '../app/instrument-catalog.mjs';
import {buildResearchWarehouse,batchRows} from '../app/research-warehouse.mjs';
import equities from '../data/equities.json';
import lotto from '../data/lotto649.json';
import power from '../data/superlotto638.json';
import daily from '../data/daily539.json';
import usPowerball from '../data/us-powerball.json';
import usMegaMillions from '../data/us-megamillions.json';
import researchFeed from '../data/research-feed.json';
import researchReadiness from '../data/research-model-readiness.json';
import {researchPublicStatus} from '../app/research-public-status.mjs';
import {researchWarehouseConnectionStatus,safeScheduledError} from '../app/research-warehouse-health.mjs';
import {buildActionReview,DEFAULT_ACTION_CONFIG,normalizeActionConfig} from '../app/action-engine.mjs';
import {validateMarketImport,evaluateSnapshot,summarizeEvaluations,candidateReadiness,releaseReadiness} from '../app/action-outcome.mjs';
import {GAMES,validateReport,emptyWorkspace,type Game,type Workspace,type Plan,type RecordItem,type Article} from '../app/domain';
import {collectPortfolioAiHistory,collectPortfolioDaily,collectPortfolioValuations,licensedMarket} from './portfolio-daily-collection.mjs';
import {isPortfolioValuationSchedule,isPortfolioValuationBatchSchedule} from './portfolio-valuation-collection.mjs';
import {CollectionDatabaseError,hasCollectorAccess} from './collection-database.mjs';
import {withPublishedPortfolioResearch} from './portfolio-valuation.mjs';
import {collectOfficialEvents} from './portfolio-official-events.mjs';
import {collectAsiaMarketCalendar} from './public-market-calendar-feed.mjs';
import {collectExchangeMarketCalendar} from './exchange-market-calendar.mjs';
import {MARKET_CODES} from '../app/four-market-calendar-data.mjs';
import {collectOfficialCompanyNews,companyNewsQuery,OFFICIAL_COMPANY_NEWS_CRON,OFFICIAL_COMPANY_NEWS_SYMBOLS,readOfficialCompanyNews,readOfficialCompanyNewsAdminMetrics} from './official-company-news.mjs';
import {loadMemberNewsScope,readMemberNewsArchive,readMemberNewsSupplement} from './member-news-scope.mjs';
import {enrichOfficialNewsEvent} from '../app/official-news-language.mjs';
import {uniqueNewsSymbol} from '../app/news-search.mjs';
import {readAdminNewsDesk} from './admin-news-desk.mjs';
import {resolveMemberMarketIdentities} from './member-market-identities.mjs';
import {readMemberMarketAnnouncements} from './member-market-announcements.mjs';
import memberSecSnapshot from '../data/member-sec-snapshot.json' with {type:'json'};
import {enrichOfficialEvent} from '../app/portfolio-outlook-scenarios.mjs';
import {collectSharedCloses,screenCoverage} from './shared-screen.mjs';
import {scheduledOperation} from './scheduled-routing.mjs';

type Env={OFFICIAL_NEWS_COLLECTION_DB_KEY?:string;PORTFOLIO_COLLECTION_DB_KEY?:string;QPL_OFFICIAL_NEWS_COLLECTOR_TOKEN?:string;QPL_SHARED_VALUATION_COLLECTOR_TOKEN?:string;PORTFOLIO_MARKET_DATA_TOKEN?:string;PORTFOLIO_MARKET_DATA_RIGHTS?:string;ASSETS:{fetch:(r:Request)=>Promise<Response>};SUPABASE_URL?:string;SUPABASE_ANON_KEY?:string;LAB_SUPABASE_URL?:string;LAB_SUPABASE_SERVICE_KEY?:string;SITE_URL?:string;OPENAI_API_KEY?:string;OPENAI_PORTFOLIO_MODEL?:string;PORTFOLIO_OPENAI_ENCRYPTION?:string};
type User={id:string;email:string;email_confirmed_at?:string};
class HttpError extends Error{constructor(public status:number,message:string,public code?:string){super(message)}}
async function membership(e:Env,token:string,uid:string){const rows=await request(e,`/rest/v1/memberships?user_id=eq.${uid}&select=plan,status,period_start,period_end`,token);return membershipView(rows[0]);}
const tokenName='__Host-qpl_session';
function cookie(token:string,maxAge=3600){return `${tokenName}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;}
function json(body:unknown,status=200,extra:Record<string,string>={}){return Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}})}
function configured(e:Env){return !!(e.SUPABASE_URL&&e.SUPABASE_ANON_KEY&&e.SITE_URL);}
function validInt(v:unknown,min:number,max:number){return typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;}
function text(v:unknown,max:number){return typeof v==='string'&&v.length<=max;}
function id(v:unknown){return typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);}
async function request(e:Env,path:string,token?:string,method='GET',body?:unknown,lab=false){const url=lab?e.LAB_SUPABASE_URL:e.SUPABASE_URL;const key=lab?e.LAB_SUPABASE_SERVICE_KEY:e.SUPABASE_ANON_KEY;if(!url||!key)throw new HttpError(503,lab?'研究資料庫尚未連接。':'會員服务尚未連接。');if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))throw new HttpError(503,'資料庫網址設定不正確。');const response=await fetch(`${url}${path}`,{method,headers:{apikey:key,Authorization:`Bearer ${lab?key:(token||key)}`,'Content-Type':'application/json',Prefer:'return=representation,resolution=merge-duplicates'},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json().catch(()=>null);if(!response.ok){if(response.status===429)throw new HttpError(429,'請求過於頻繁，請稍後再試。');if(response.status===401||response.status===403)throw new HttpError(401,'請重新登入或確認帳號權限。');throw new HttpError(400,'操作未完成。請檢查輸入內容、驗證狀態或服務設定。',typeof data?.code==='string'?data.code:undefined);}return data;}
function getToken(r:Request){const val=r.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(tokenName+'='));return val?decodeURIComponent(val.slice(tokenName.length+1)):undefined;}
async function user(e:Env,r:Request){const token=getToken(r);if(!token)throw new HttpError(401,'請先登入。');const u=await request(e,'/auth/v1/user',token) as User;if(!u.id||!u.email_confirmed_at)throw new HttpError(403,'請先完成 Email 驗證。');const profiles=await request(e,`/rest/v1/profiles?id=eq.${u.id}&select=id,email,role,monthly_budget`,token) as {role:string;monthly_budget:number}[];if(!profiles[0])throw new HttpError(403,'會員資料尚未建立。');return {u,token,profile:profiles[0]};}
async function loadWorkspace(e:Env,token:string,uid:string,profile:{role:string;monthly_budget:number}):Promise<Workspace>{const [plans,records,articles]=await Promise.all([request(e,`/rest/v1/plans?user_id=eq.${uid}&select=payload&order=created_at.desc`,token),request(e,`/rest/v1/records?user_id=eq.${uid}&select=payload&order=created_at.desc`,token),request(e,'/rest/v1/articles?select=payload',token)]) as {payload:never}[][];let lab={runs:[],audit:[],activeRun:null,previousRun:null};if(profile.role==='admin'&&e.LAB_SUPABASE_URL&&e.LAB_SUPABASE_SERVICE_KEY){const result=await request(e,'/rest/v1/lab_state?id=eq.1&select=state',undefined,'GET',undefined,true) as {state:typeof lab}[];lab=result[0]?.state||lab;}return {...emptyWorkspace,plans:plans.map(p=>p.payload),records:records.map(p=>p.payload),articles:articles.map(p=>p.payload),monthlyBudget:profile.monthly_budget,...lab};}
async function body(r:Request){if(Number(r.headers.get('content-length')||0)>1048576)throw new HttpError(413,'內容超過 1 MB。');const raw=await r.text();if(raw.length>1048576)throw new HttpError(413,'內容超過 1 MB。');try{return JSON.parse(raw) as Record<string,unknown>}catch{throw new HttpError(400,'無效的 JSON。')}}
async function upsertWarehouse(e:Env,table:string,conflict:string,rows:any[],size=500){for(const batch of batchRows(rows,size)){if(!batch.length)continue;await request(e,`/rest/v1/${table}?on_conflict=${conflict}`,undefined,'POST',batch,true);}}
function warehouseSnapshot(){return buildResearchWarehouse({equities,quarterly,macro:macroSeries,context:marketContext,digital:digitalAssets,etfs:ETFS,lotteries:[lotto,power,daily,usPowerball,usMegaMillions],researchFeed,researchReadiness});}
async function researchWarehousePublicStatus(e:Env){
 const configuredStatus=researchWarehouseConnectionStatus({labUrl:e.LAB_SUPABASE_URL,labServiceKey:e.LAB_SUPABASE_SERVICE_KEY,feed:researchFeed});
 if(!configuredStatus.bindingsConfigured)return configuredStatus;
 const expectedDatasetKeys=warehouseSnapshot().statuses.map((row:any)=>row.dataset_key).sort();
 const datasetFilter=encodeURIComponent(`(${expectedDatasetKeys.join(',')})`);
 try{
  const [runs,datasetRows,evidenceRows]=await Promise.all([
   request(e,'/rest/v1/ops_ingestion_runs?select=started_at,completed_at,status,details&dataset_key=eq.research_warehouse_full&order=started_at.desc&limit=20',undefined,'GET',undefined,true),
   request(e,`/rest/v1/ops_dataset_status?select=dataset_key,updated_at&dataset_key=in.${datasetFilter}&order=dataset_key.asc`,undefined,'GET',undefined,true),
   request(e,'/rest/v1/evidence_filing_observations?select=document_id&order=document_id.asc&limit=10000',undefined,'GET',undefined,true)
  ]);
  const success=runs.find((run:any)=>run.status==='success');
  const actualFilingIds=Array.isArray(evidenceRows)?evidenceRows.map((row:any)=>row.document_id):null;
  return researchWarehouseConnectionStatus({labUrl:e.LAB_SUPABASE_URL,labServiceKey:e.LAB_SUPABASE_SERVICE_KEY,feed:researchFeed,verification:{readSucceeded:true,lastAttemptStatus:runs[0]?.status||null,lastSuccessfulAt:success?.completed_at||null,fullSyncStartedAt:success?.started_at||null,actualFilingIds,expectedDatasetKeys,datasetRows}});
 }catch{
  return researchWarehouseConnectionStatus({labUrl:e.LAB_SUPABASE_URL,labServiceKey:e.LAB_SUPABASE_SERVICE_KEY,feed:researchFeed,verification:{readSucceeded:false,lastAttemptStatus:'unavailable',expectedDatasetKeys}});
 }
}
export async function syncResearchWarehouse(e:Env){
 if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)throw new HttpError(503,'Research warehouse database is not connected.');
 const startedAt=new Date().toISOString(),warehouse=warehouseSnapshot();
 let marketCount=0;
 try{
  await upsertWarehouse(e,'ref_sources','source_key',warehouse.sources,100);
  await upsertWarehouse(e,'ref_instruments','symbol',warehouse.instruments,100);
  await upsertWarehouse(e,'fund_profiles','symbol',warehouse.fundProfiles,100);
  // The scheduled, verified importer owns these datasets after first successful reconciliation.
  // A previous Worker deployment must never overwrite its facts or receipt.
  const owner=await request(e,'/rest/v1/ops_dataset_status?select=notes&dataset_key=eq.fundamental_quarter&limit=1',undefined,'GET',undefined,true) as any[];
  const managed=Boolean(owner[0]?.notes?.quarterlySha256);
  if(!managed){
   await upsertWarehouse(e,'fundamental_facts','symbol,period_type,period_end,metric',warehouse.annualFacts,500);
   await upsertWarehouse(e,'fundamental_facts','symbol,period_type,period_end,metric',warehouse.quarterFacts,500);
   await upsertWarehouse(e,'fundamental_facts','symbol,period_type,period_end,metric',warehouse.ttmFacts,500);
  }
  await upsertWarehouse(e,'macro_series','series_key',warehouse.macroSeries,100);
  await upsertWarehouse(e,'macro_observations','series_key,observation_date',warehouse.macroObservations,500);
  await upsertWarehouse(e,'fx_observations','source_key,observation_date,pair',warehouse.fxObservations,500);
  await upsertWarehouse(e,'digital_facts','symbol,observation_date,metric,source_key',warehouse.digitalFacts,200);
  await upsertWarehouse(e,'evidence_sources','id',warehouse.evidenceSources,50);
  await upsertWarehouse(e,'evidence_documents','id',warehouse.evidenceDocuments,200);
  await upsertWarehouse(e,'evidence_document_entities','document_id,symbol',warehouse.evidenceEntities,300);
  await upsertWarehouse(e,'evidence_filing_observations','document_id',warehouse.evidenceFilings,200);
  await upsertWarehouse(e,'lottery_games','game_key',warehouse.lotteryGames,20);
  await upsertWarehouse(e,'lottery_draws','game_key,draw_id',warehouse.lotteryDraws,400);
  await upsertWarehouse(e,'ops_dataset_status','dataset_key',warehouse.statuses.filter((row:any)=>!managed||row.domain!=='fundamental').map((row:any)=>({...row,updated_at:startedAt})),100);
  const approvedMarket=await request(e,'/rest/v1/action_market_observations?select=symbol,session_date,adjusted_close,currency,source,source_url,retrieved_at,quality_status,rights_status&quality_status=eq.verified&rights_status=eq.approved&limit=10000',undefined,'GET',undefined,true);
  if(Array.isArray(approvedMarket)&&approvedMarket.length){
   const prices=approvedMarket.map((x:any)=>({symbol:x.symbol,session_date:x.session_date,price_type:'adjusted_close',value:x.adjusted_close,currency:x.currency,source_key:'market_price_provider',quality_status:x.quality_status,rights_status:x.rights_status,retrieved_at:x.retrieved_at,metadata:{provider:x.source,sourceUrl:x.source_url}}));
   await upsertWarehouse(e,'market_prices','symbol,session_date,price_type,source_key',prices,500);marketCount=prices.length;
   await upsertWarehouse(e,'ops_dataset_status','dataset_key',[{dataset_key:'market_prices',domain:'market',status:'partial',record_count:marketCount,coverage_start:prices.map((x:any)=>x.session_date).sort()[0],coverage_end:prices.map((x:any)=>x.session_date).sort().at(-1),last_retrieved_at:prices.map((x:any)=>x.retrieved_at).sort().at(-1),rights_status:'approved',source_keys:['market_price_provider'],notes:{mirroredFrom:'action_market_observations'},updated_at:startedAt}],20);
  }
  const counts={sources:warehouse.sources.length,instruments:warehouse.instruments.length,funds:warehouse.fundProfiles.length,annualFacts:managed?0:warehouse.annualFacts.length,quarterFacts:managed?0:warehouse.quarterFacts.length,ttmFacts:managed?0:warehouse.ttmFacts.length,macro:warehouse.macroObservations.length,fx:warehouse.fxObservations.length,digital:warehouse.digitalFacts.length,evidenceDocuments:warehouse.evidenceDocuments.length,evidenceFilings:warehouse.evidenceFilings.length,lottery:warehouse.lotteryDraws.length,market:marketCount};
  await request(e,'/rest/v1/ops_ingestion_runs',undefined,'POST',{dataset_key:'research_warehouse_full',started_at:startedAt,completed_at:new Date().toISOString(),status:'success',record_count:Object.values(counts).reduce((a:any,b:any)=>a+b,0),details:counts},true);
  return {ok:true,counts};
 }catch(err){
  try{await request(e,'/rest/v1/ops_ingestion_runs',undefined,'POST',{dataset_key:'research_warehouse_full',started_at:startedAt,completed_at:new Date().toISOString(),status:'failed',record_count:0,details:{error:err instanceof Error?err.message:'unknown'}},true);}catch{}
  throw err;
 }
}
async function actionConfig(e:Env){if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)return DEFAULT_ACTION_CONFIG;try{const rows=await request(e,'/rest/v1/action_model_configs?select=config&order=version.desc&limit=1',undefined,'GET',undefined,true);return normalizeActionConfig(rows[0]?.config||DEFAULT_ACTION_CONFIG);}catch{return DEFAULT_ACTION_CONFIG;}}
function utcDate(d=new Date()){return d.toISOString().slice(0,10)}
async function actionLearningStatus(e:Env){
 if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)return {ready:false,status:'blocked',reason:'Research model database is not connected.',marketObservations:0,approvedMarketObservations:0,snapshots:0,evaluatedSnapshots:0,lastRun:null,candidates:0};
 try{
  const [market,approved,snapshots,evaluated,runs,candidates]=await Promise.all([
   request(e,'/rest/v1/action_market_observations?select=symbol&limit=5000',undefined,'GET',undefined,true),
   request(e,'/rest/v1/action_market_observations?select=symbol&quality_status=eq.verified&rights_status=eq.approved&limit=5000',undefined,'GET',undefined,true),
   request(e,'/rest/v1/action_outcomes?select=id&limit=5000',undefined,'GET',undefined,true),
   request(e,'/rest/v1/action_outcomes?select=id&evaluation_complete=eq.true&limit=5000',undefined,'GET',undefined,true),
   request(e,'/rest/v1/action_daily_runs?select=run_date,run_at,snapshot_count,evaluated_count,candidate_count,status,details&order=run_date.desc&limit=1',undefined,'GET',undefined,true),
   request(e,'/rest/v1/action_model_candidates?select=id&status=eq.pending&limit=5000',undefined,'GET',undefined,true)
  ]);
  const ready=approved.length>0&&snapshots.length>0;
  return {ready,status:ready?'learning':'blocked',reason:ready?'Verified and rights-approved market observations are available for outcome evaluation.':'Outcome learning remains blocked until approved market observations and shadow snapshots are both available.',marketObservations:market.length,approvedMarketObservations:approved.length,snapshots:snapshots.length,evaluatedSnapshots:evaluated.length,lastRun:runs[0]||null,candidates:candidates.length};
 }catch{return {ready:false,status:'blocked',reason:'Learning status could not be verified.',marketObservations:0,approvedMarketObservations:0,snapshots:0,evaluatedSnapshots:0,lastRun:null,candidates:0};}
}
export async function runDailyActionLearning(e:Env,now=new Date()){
 if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)throw new HttpError(503,'AI model research database is not connected.');
 const runDate=utcDate(now),config=await actionConfig(e),review=buildActionReview({watchlist:equities.companies.map((x:any)=>x.symbol),companies:equities.companies,config,retrievedAt:equities.retrievedAt});
 let snapshotCount=0,evaluatedCount=0,candidateCount=0;
 for(const row of review.rows){
  const evidence={signals:row.signals,evaluation:config.evaluation,thresholds:config.thresholds,mode:config.mode,retrievedAt:equities.retrievedAt,source:'QuantPath verified financial snapshot'};
  await request(e,'/rest/v1/action_outcomes?on_conflict=symbol,decision_date,config_version',undefined,'POST',{
   symbol:row.symbol,generated_at:review.generatedAt,decision_date:runDate,action:row.action,score:row.score,confidence:row.confidence,config_version:config.version,evidence,outcome:{},evaluation_complete:false,next_evaluation_date:runDate
  },true);snapshotCount++;
 }
 const pending=await request(e,`/rest/v1/action_outcomes?select=id,symbol,decision_date,generated_at,action,score,confidence,config_version,evidence,outcome,evaluation_complete,next_evaluation_date&evaluation_complete=eq.false&decision_date=lte.${runDate}&order=decision_date.asc&limit=1000`,undefined,'GET',undefined,true);
 for(const snapshot of pending){
  const benchmarkSymbol=snapshot.evidence?.evaluation?.benchmarkSymbol||'VTI';
  const [assetMarket,benchmarkMarket]=await Promise.all([
   request(e,`/rest/v1/action_market_observations?select=symbol,session_date,adjusted_close,currency,source,quality_status,rights_status&symbol=eq.${encodeURIComponent(snapshot.symbol)}&quality_status=eq.verified&rights_status=eq.approved&session_date=gt.${snapshot.decision_date}&order=session_date.asc&limit=500`,undefined,'GET',undefined,true),
   snapshot.symbol===benchmarkSymbol?Promise.resolve([]):request(e,`/rest/v1/action_market_observations?select=symbol,session_date,adjusted_close,currency,source,quality_status,rights_status&symbol=eq.${encodeURIComponent(benchmarkSymbol)}&quality_status=eq.verified&rights_status=eq.approved&session_date=gt.${snapshot.decision_date}&order=session_date.asc&limit=500`,undefined,'GET',undefined,true)
  ]);
  const result=evaluateSnapshot(snapshot,[...assetMarket,...benchmarkMarket],runDate);
  if(result.evaluated||result.complete){
   await request(e,`/rest/v1/action_outcomes?id=eq.${snapshot.id}`,undefined,'PATCH',{outcome:result.outcome,evaluated_at:new Date().toISOString(),evaluation_complete:result.complete,next_evaluation_date:result.nextEvaluationDate},true);
   evaluatedCount+=result.evaluated;
  }
 }
 const evaluated=await request(e,'/rest/v1/action_outcomes?select=symbol,decision_date,config_version,evidence,outcome&evaluated_at=not.is.null&limit=5000',undefined,'GET',undefined,true);
 const modelIds=config.models.filter((m:any)=>m.enabled).map((m:any)=>m.id),summaries=summarizeEvaluations(evaluated,modelIds,config.evaluation.horizonsDays);
 for(const s of summaries){
  const existing=await request(e,`/rest/v1/action_model_evaluations?select=id&model_id=eq.${encodeURIComponent(s.modelId)}&config_version=eq.${config.version}&horizon_days=eq.${s.horizonDays}&limit=1`,undefined,'GET',undefined,true);
  const payload={model_id:s.modelId,config_version:config.version,horizon_days:s.horizonDays,sample_count:s.sampleCount,hit_rate:s.hitRate,avg_excess_return:s.avgExcessReturn,max_drawdown:null,details:s,evaluated_at:new Date().toISOString()};
  if(existing[0]?.id)await request(e,`/rest/v1/action_model_evaluations?id=eq.${existing[0].id}`,undefined,'PATCH',payload,true);else await request(e,'/rest/v1/action_model_evaluations',undefined,'POST',payload,true);
 }
 const gate=candidateReadiness(summaries,{minimumModels:config.thresholds.minimumModels,horizonDays:90});
 if(gate.ready){
  const pendingCandidates=await request(e,`/rest/v1/action_model_candidates?select=id&base_config_version=eq.${config.version}&status=eq.pending&limit=1`,undefined,'GET',undefined,true);
  if(!pendingCandidates.length){
   const weights=Object.fromEntries(gate.eligible.map((s:any)=>[s.modelId,Math.max(1,s.hitRate)])),sum=Object.values(weights).reduce((a:any,b:any)=>a+b,0) as number;
   const proposal={...config,mode:'shadow',note:'Automatically proposed from benchmark-adjusted evaluation; requires administrator review.',models:config.models.map((m:any)=>weights[m.id]?{...m,weight:Math.round(weights[m.id]/sum*100)}:m)};
   await request(e,'/rest/v1/action_model_candidates',undefined,'POST',{base_config_version:config.version,proposed_config:proposal,metrics:{gate,summaries},status:'pending'},true);candidateCount=1;
  }
 }
 const status=gate.ready?'success':snapshotCount?'partial':'blocked';
 await request(e,'/rest/v1/action_daily_runs?on_conflict=run_date',undefined,'POST',{run_date:runDate,run_at:new Date().toISOString(),snapshot_count:snapshotCount,evaluated_count:evaluatedCount,candidate_count:candidateCount,status,details:{configVersion:config.version,marketGate:gate.reason}},true);
 return {runDate,snapshotCount,evaluatedCount,candidateCount,status,gate};
}
async function portfolioWithQuotes(e:Env,positions:any[],today:string){
 if(!positions.some(positionInstrument)||!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)return positions;
 try{
  // This public-market query is the same for every account and carries no holdings or member identifiers.
  const quotes=await request(e,`/rest/v1/market_prices?select=symbol,session_date,price_type,value,currency,source_key,quality_status,rights_status&price_type=eq.close&quality_status=eq.verified&rights_status=eq.approved&session_date=gte.${portfolioQuoteStart(today)}&session_date=lte.${today}&order=session_date.desc,retrieved_at.desc,source_key.asc&limit=1000`,undefined,'GET',undefined,true);
  return attachPortfolioQuotes(positions,quotes,today);
 }catch{return positions;}
}
const portfolioConnectionRpc='/rest/v1/rpc/portfolio_openai_connection';
const restrictedPortfolioModel={status:'restricted',model:null};
const unavailablePortfolioModel={status:'membership-unavailable',model:null};

async function portfolioResearchAccess(e:Env,token:string,uid:string){
 try {
  const access=await membership(e,token,uid);
  return access.plan==='research'||access.plan==='pro';
 } catch {
  throw new HttpError(503,'Membership access could not be checked. Please try again. / 暫時無法確認會員權益，請重試。',unavailablePortfolioModel.status);
 }
}

async function portfolioModelConfiguration(e:Env,token:string){
 let personal='unavailable';
 if(portfolioKeyEncryptionReady(e.PORTFOLIO_OPENAI_ENCRYPTION)){
  const connection=await request(e,portfolioConnectionRpc,token,'POST',{p_action:'status'}).catch(()=>null);
  if(connection?.status==='connected')return {status:'available',model:memberPortfolioModel,personal:'connected'};
  if(connection?.status==='disconnected')personal='disconnected';
 }
 const model=configuredPortfolioModel(e);
 if(!model)return {status:'not-configured',model:null,personal};
 return {status:'available',model,personal};
}

async function portfolioModelAccess(e:Env,token:string,uid:string){
 return await portfolioResearchAccess(e,token,uid)?portfolioModelConfiguration(e,token):restrictedPortfolioModel;
}

async function portfolioData(e:Env,token:string,uid:string,positions:any[],now:Date){
 const today=portfolioDate(now);
 const [priced,ai]=await Promise.all([portfolioWithQuotes(e,positions,today),portfolioModelAccess(e,token,uid).catch(error=>{
  if(error instanceof HttpError&&error.code===unavailablePortfolioModel.status)return unavailablePortfolioModel;
  throw error;
 })]);
 if(ai.status==='restricted'||ai.status===unavailablePortfolioModel.status)return {positions:priced,today,evidence:[],ai};
 return {positions:priced,today,evidence:portfolioEvidence(positions,{feed:researchFeed,quarterly,now}),officialNews:officialPortfolioNews(marketContext,now),ai};
}
type CalendarFeedSource={status:string;events:unknown[]};

async function cachedCalendarFeed(url:URL, loadSources:(now:Date)=>Promise<CalendarFeedSource[]>){
 if(url.search)return json({status:'invalid'},400);
 const cache=(globalThis.caches as (CacheStorage & {default?:Cache})|undefined)?.default;
 const key=new Request(url.href);
 const cached=await cache?.match(key).catch(()=>undefined);
 if(cached)return cached;
 const checkedAt=new Date();
 const sources=await loadSources(checkedAt);
 const allReachable=sources.length>0&&sources.every(source=>source.status!=='unavailable');
 const response=json({generatedAt:checkedAt.toISOString(),sources},200,{
  'Cache-Control':`public, max-age=${allReachable?300:60}`,'X-Robots-Tag':'noindex'
 });
 if(cache)await cache.put(key,response.clone()).catch(()=>{});
 return response;
}

function officialPortfolioOutlookFeed(url:URL){
 return cachedCalendarFeed(url,async now=>{
  const {sources}=await collectOfficialEvents({now});
  return sources.map(source=>({...source,events:source.events.map(enrichOfficialEvent)}));
 });
}

function publicMarketCalendarFeed(url:URL){
 return cachedCalendarFeed(url,async now=>{
  const [portfolioResponse,asia,exchanges]=await Promise.all([
   officialPortfolioOutlookFeed(new URL('/api/official-portfolio-outlook-feed',url)),
   collectAsiaMarketCalendar({now}),
   collectExchangeMarketCalendar({now}),
  ]);
  type LegacySource=CalendarFeedSource & {id:string;market:string;events:{localDate:string}[]};
  const portfolio=await portfolioResponse.json() as {generatedAt:string;sources:LegacySource[]};
  const releaseSources=portfolio.sources.map(source=>{
   const dates=source.events.map(event=>event.localDate).sort();
   return {...source,calendarType:'release',checkedAt:source.status==='ok'?portfolio.generatedAt:null,
    kinds:['us-fed','tw-cbc'].includes(source.id)?['policy']:['macro'],
    coverageFrom:dates[0]??null,coverageThrough:dates.at(-1)??null};
  });
  return [...releaseSources,...asia,...exchanges]
   .sort((a,b)=>MARKET_CODES.indexOf(a.market)-MARKET_CODES.indexOf(b.market));
 });
}

export async function handleApi(r:Request,e:Env):Promise<Response>{const url=new URL(r.url),path=url.pathname.slice(5);try{
 if(r.method!=='GET'&&r.method!=='POST')throw new HttpError(405,'不支援此方法。');
 if(r.method==='POST'&&r.headers.get('Origin')!==url.origin)throw new HttpError(403,'不允許跨來源操作。');
 if(path==='session'&&r.method==='GET'){
  if(!configured(e))return json({configured:false,user:null});
  if(!getToken(r))return json({configured:true,user:null});
  try{const {u,token,profile}=await user(e,r);return json({configured:true,user:{email:u.email,role:profile.role},workspace:await loadWorkspace(e,token,u.id,profile)});}catch(err){if(err instanceof HttpError&&(err.status===401||err.status===403))return json({configured:true,user:null},200,{'Set-Cookie':cookie('',0)});throw err;}
 }
 if(path==='data-status'&&r.method==='GET')return json({quarterly:{retrievedAt:quarterly.retrievedAt,companies:quarterly.companies.length,periods:quarterly.companies.reduce((n,c)=>n+c.quarters.length,0)},equities:{retrievedAt:equities.retrievedAt,hash:equities.hash,companies:equities.companies.length},research:researchPublicStatus(researchFeed,researchReadiness),researchWarehouse:await researchWarehousePublicStatus(e),membershipRelease:publicMembershipReleaseStatus(membershipReleaseGate,{billingEnabled:BILLING_ENABLED}),recoveryReadiness:publicRecoveryReadiness(recoveryReadinessManifest),lottery:[lotto,power,daily].map(d=>({game:d.game,count:d.count,retrievedAt:d.retrievedAt,coverageEnd:d.coverageEnd})),usLottery:[usPowerball,usMegaMillions].map(d=>({game:d.game,count:d.count,retrievedAt:d.retrievedAt,coverageEnd:d.coverageEnd}))});
 if(path==='official-portfolio-outlook-feed')return r.method==='GET'?await officialPortfolioOutlookFeed(url):json({status:'method-not-allowed'},405);
 if(path==='public-market-calendar')return r.method==='GET'?await publicMarketCalendarFeed(url):json({status:'method-not-allowed'},405);
 if(path==='public-company-news'){
  if(r.method!=='GET')return json({status:'method-not-allowed'},405);
  const query=companyNewsQuery(url.searchParams);
  if(!query)return json({error:'Invalid company-news filter / 股票動態篩選無效。'},400);
  return json(await readOfficialCompanyNews(e,query));
 }
 if(path==='quarterly-preview'&&r.method==='GET')return json({...quarterly,preview:true,companies:quarterly.companies.filter(c=>c.symbol==='NVDA').map(c=>({...c,quarters:c.quarters.slice(0,4)}))});
 if(path==='research-preview'&&r.method==='GET')return json({...equities,preview:true,companies:equities.companies.slice(0,1).map(c=>({...c,years:c.years.slice(0,3)}))});
 if(path==='checkout'&&r.method==='POST')throw new HttpError(503,'Subscriptions are not open yet / 訂閱尚未開放，不會扣款。');
 if(path==='logout'&&r.method==='POST'){let revoked=true;try{const token=getToken(r);if(token)await request(e,'/auth/v1/logout',token,'POST');}catch{revoked=false;}return json({ok:true,scope:'this_browser',upstreamRevoked:revoked},200,{'Set-Cookie':cookie('',0)});}
 if(!configured(e))throw new HttpError(503,'會員服務尚未連接；請先使用示範工作台。');
 if(['login','signup','reset'].includes(path)&&r.method==='POST'){
  const b=await body(r);if(!text(b.email,254)||!/^\S+@\S+\.\S+$/.test(b.email as string))throw new HttpError(400,'請輸入有效信箱。');
  if(path==='reset'){await request(e,`/auth/v1/recover?redirect_to=${encodeURIComponent(e.SITE_URL+'/reset-password.html')}`,undefined,'POST',{email:b.email});return json({ok:true});}
  if(!text(b.password,256)||(b.password as string).length<12)throw new HttpError(400,'密碼至少需要 12 個字元。');
  if(path==='signup'){await request(e,`/auth/v1/signup?redirect_to=${encodeURIComponent(e.SITE_URL!+'/#login')}`,undefined,'POST',{email:b.email,password:b.password});return json({ok:true});}
  const d=await request(e,'/auth/v1/token?grant_type=password',undefined,'POST',{email:b.email,password:b.password}) as {access_token:string;expires_in:number;user:User};
  if(!d.user.email_confirmed_at)throw new HttpError(403,'請先完成 Email 驗證。');
  return json({ok:true},200,{'Set-Cookie':cookie(d.access_token,Math.min(d.expires_in,3600))});
 }
 if(path==='password'&&r.method==='POST'){
  const b=await body(r);if(!text(b.access_token,8192)||!text(b.password,256)||(b.password as string).length<12)throw new HttpError(400,'重設資訊無效，密碼至少 12 個字元。');
  await request(e,'/auth/v1/user',b.access_token as string,'PUT',{password:b.password});return json({ok:true},200,{'Set-Cookie':cookie('',0)});
 }
 const {u,token,profile}=await user(e,r);
 if(path==='member-news-scope'||path==='member-news-evidence'||path==='member-news-feed'){
  if(r.method!=='GET')return json({status:'method-not-allowed'},405);
  const feedOnly=path==='member-news-feed';
  const feedFilters=new URLSearchParams(url.searchParams);
  const feedMarket=feedFilters.get('market')??'';
  const feedGroup=feedFilters.get('scope')??'';
  const supplement=feedFilters.get('supplemental');
  feedFilters.delete('market');
  const feedQuery=feedOnly?companyNewsQuery(feedFilters):null;
  if(feedOnly&&(!feedQuery||(supplement!==null&&supplement!=='1')||!['','TW','US','JP','KR'].includes(feedMarket)||!['','held','watch','following'].includes(feedGroup)))
   return json({status:'invalid'},400);
  const access=await membership(e,token,u.id).catch(()=>null);
  const research=access?.plan==='research'||access?.plan==='pro'?'available':access?'restricted':'unavailable';
  const scope=await loadMemberNewsScope({userId:u.id,research,feedOnly,
   read:(resource:string,method:string,body?:unknown)=>request(e,resource,token,method,body),
  });
  if(feedQuery){
   const listings=scope.listings.filter(row=>(!feedMarket||row.market===feedMarket)&&(!feedGroup||row.groups.includes(feedGroup)));
   const archive=await readMemberNewsArchive({listings,query:{...feedQuery,q:uniqueNewsSymbol(feedQuery.q)??feedQuery.q},
    readBatch:(selected,filters)=>request(e,'/rest/v1/rpc/read_member_official_news_feed',token,'POST',{
     p_listings:selected.map(({market,symbol})=>({market,symbol})),p_from:filters.from,p_to:filters.to,
     p_query:filters.q,p_limit:filters.limit,p_offset:filters.offset,
    }),
    readPublic:filters=>readOfficialCompanyNews(e,filters),
   });
   const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'};
   if(supplement==='1')return json(await readMemberNewsSupplement({
    listings,archive,query:{...feedQuery,q:uniqueNewsSymbol(feedQuery.q)??feedQuery.q},
    resolveIdentities:listings=>resolveMemberMarketIdentities(listings,{snapshot:memberSecSnapshot}),
    readAnnouncements:(identities,options)=>readMemberMarketAnnouncements(identities,{...options,snapshot:memberSecSnapshot}),
   }),200,headers);
   return json({listings,sources:scope.sources,archive:{...archive,events:Array.isArray(archive?.events)?archive.events.map(enrichOfficialNewsEvent):[]}},200,headers);
  }
  if(path==='member-news-scope')return json(scope,200,{'X-Robots-Tag':'noindex'});
  const configuredSymbols=new Set(OFFICIAL_COMPANY_NEWS_SYMBOLS);
  const untracked=scope.listings.filter(item=>
   !configuredSymbols.has(item.symbol)||findInstrument(item.symbol)?.market!==`${item.market}-listed`);
  if(!untracked.length)return json({listings:[]},200,{'X-Robots-Tag':'noindex'});
  const identities=await resolveMemberMarketIdentities(untracked,{snapshot:memberSecSnapshot});
  const announcements=await readMemberMarketAnnouncements(identities,{snapshot:memberSecSnapshot});
  const listingKey=(item:{market:string;symbol:string})=>`${item.market}:${item.symbol}`;
  const archive=new Map(announcements.map(item=>[listingKey(item),item]));
  return json({listings:identities.map(({market,symbol,status,name,sourceUrl,sourceLabel})=>({
   market,symbol,identityStatus:status,name,sourceUrl,sourceLabel,archive:archive.get(listingKey({market,symbol})),
  }))},200,{'X-Robots-Tag':'noindex'});
 }
 if(path==='admin-news-desk'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  if(r.method!=='GET')return json({status:'method-not-allowed'},405);
  const desk=await readAdminNewsDesk({
   readOfficial:({from})=>readOfficialCompanyNews(e,{limit:30,symbol:null,offset:0,from}),
   readMetrics:()=>readOfficialCompanyNewsAdminMetrics(e),
   readReceipts:()=>request(e,'/rest/v1/rpc/news_editorial_daily_status',token,'POST',{p_limit:14}),
  });
  return json({...desk,setup:{
   officialWriter:hasCollectorAccess(e,'official-news'),
   valuationWriter:hasCollectorAccess(e,'shared-valuation'),
   displayPrices:licensedMarket(e),
  }},200,{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'});
 }
 if(path==='admin-portfolio-research-edition'){
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'};
  if(profile.role!=='admin')return json({status:'restricted'},403,headers);
  if(r.method!=='POST')return json({status:'method-not-allowed'},405,headers);
  const reports=(await body(r))?.reports;
  if(!Array.isArray(reports)||reports.length<1||reports.length>50)
   return json({status:'invalid'},400,headers);
  try{
   return json(await request(e,'/rest/v1/rpc/admin_publish_portfolio_research_edition_reports',token,'POST',{
    p_reports:reports,
   }),200,headers);
  }catch(error){
   if(error instanceof HttpError&&['PGRST202','42883'].includes(error.code??''))
    return json({status:'unavailable'},503,headers);
   throw error;
  }
 }
 if(path==='membership'&&r.method==='GET')return json(await membership(e,token,u.id));
 if(path==='news-follows'){
  const endpoint='/rest/v1/rpc/member_official_news_follows';
  if(r.method==='GET')return json(await request(e,endpoint,token,'POST',{}));
  const change=await body(r);
  const symbol=normalizeNewsFollowSymbol(change?.symbol);
  if(!symbol||typeof change?.following!=='boolean')return json({status:'invalid'},400);
  return json(await request(e,endpoint,token,'POST',{p_symbol:symbol,p_following:change.following}));
 }
 if(path==='portfolio-outlook'){
  if(r.method!=='GET')return json({status:'method-not-allowed'},405);
  if(!await portfolioResearchAccess(e,token,u.id))return json(restrictedPortfolioModel,403);
  const day=url.searchParams.get('date');
  if(day!==null&&!validPortfolioDate(day))return json({status:'invalid'},400);
  return json(await request(e,'/rest/v1/rpc/portfolio_outlook',token,'POST',{p_day:day}));
 }
 if(path==='portfolio-research-edition'){
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'};
  if(r.method!=='GET'&&r.method!=='POST')return json({status:'method-not-allowed'},405,headers);
  if(!await portfolioResearchAccess(e,token,u.id))return json({status:'restricted'},403,headers);
  const today=portfolioDate();
  const day=url.searchParams.get('day')??today;
  const locale=url.searchParams.get('locale')??'zh-hant';
  const prepare=r.method==='POST';
  if(!validPortfolioDate(day,today)||!['zh-hant','en','ja','ko','es'].includes(locale)||prepare&&day!==today)
   return json({status:'invalid'},400,headers);
  try{
   const edition=await request(e,'/rest/v1/rpc/portfolio_research_edition_with_availability',token,'POST',{
    p_day:day,p_prepare:prepare,p_locale:locale,
   });
   if(!edition||edition.day!==day||!['ready','not-created'].includes(edition.status))
    return json({status:'unavailable',available:false},503,headers);
   return json(edition,200,headers);
  }catch(error){
   if(error instanceof HttpError&&[401,403,429].includes(error.status))throw error;
   return json({status:'unavailable',available:false},503,headers);
  }
 }
 if(path==='portfolio-journal'){
  if(!await portfolioResearchAccess(e,token,u.id))return json(restrictedPortfolioModel,403);
  if(r.method==='GET'){
   if(url.searchParams.get('catalogue')==='1')return json(await request(e,'/rest/v1/rpc/portfolio_market_catalogue',token,'POST',{}));
   if(url.searchParams.get('sharedScreen')==='1'){
    const day=portfolioDate();
    const saved=await request(e,'/rest/v1/rpc/qpl_shared_screen',token,'POST',{}).catch(()=>null);
    const sessions=saved?.day===day?saved.sessions:
     (await request(e,'/rest/v1/rpc/portfolio_daily_valuations',token,'POST',{p_day:null}))?.marketSessions;
    return json(await screenCoverage(saved,day,sessions));
   }
   const month=url.searchParams.get('timeline');
   if(month!==null){
    const first=`${month}-01`;
    if(!/^\d{4}-\d{2}$/.test(month)||!validPortfolioDate(first))return json({status:'invalid'},400);
    return json(await request(e,'/rest/v1/rpc/portfolio_month_timeline',token,'POST',{p_month:first}));
   }
   const symbol=url.searchParams.get('symbol');
   if(symbol!==null){
    let listing;
    try {listing=validatePositionKey({account:'Chart',market:url.searchParams.get('market'),symbol});}
    catch {return json({status:'invalid'},400);}
    const period=url.searchParams.get('period')??'3M';
    const through=url.searchParams.get('through')??portfolioDate();
    if(!['1M','3M','6M','1Y'].includes(period)||!validPortfolioDate(through))return json({status:'invalid'},400);
    return json(await request(e,'/rest/v1/rpc/portfolio_instrument_timeline',token,'POST',{
     p_market:listing.market,p_symbol:listing.symbol,p_period:period,p_through:through
    }));
   }
   const day=url.searchParams.get('day');
   if(day!==null&&!validPortfolioDate(day))return json({status:'invalid'},400);
   const [board,valuations,tradeFills]=await Promise.all([
    request(e,'/rest/v1/rpc/portfolio_daily_board',token,'POST',{p_day:day}),
    request(e,'/rest/v1/rpc/portfolio_daily_valuations',token,'POST',{p_day:day}).catch(()=>null),
    day?request(e,'/rest/v1/rpc/portfolio_day_trade_fills',token,'POST',{p_day:day}).catch(()=>null):null
   ]);
   const stored=Array.isArray(valuations?.listings)?{...valuations,
    listings:valuations.listings.map((row:Record<string,unknown>)=>({...row,persisted:true}))}:null;
   return json({...board,valuations:withPublishedPortfolioResearch(stored,day??portfolioDate()),
    valuationStatus:stored?'available':'unavailable',...(day?{
     tradeFills:Array.isArray(tradeFills)?tradeFills:[],
     tradeStatus:Array.isArray(tradeFills)?'available':'unavailable',
    }:{})});
  }
  const b=await body(r);
  if(b.operation==='watch'){
   let symbol;
   try{({symbol}=validatePositionKey({market:'US',account:'Watch',symbol:b.symbol}));}catch{return json({status:'invalid'},400);}
   if(typeof b.add!=='boolean')return json({status:'invalid'},400);
   const result=await request(e,'/rest/v1/rpc/change_portfolio_daily_watch',token,'POST',{p_symbol:symbol,p_add:b.add});
   return json(result,result.status==='limit'?409:200);
  }
  let holding;
  try{holding=validatePositionKey({market:'US',account:b.account,symbol:b.symbol});}catch{return json({status:'invalid'},400);}
  const action=b.action;
  if(!id(b.eventId)||!validPortfolioDate(b.day)||typeof action!=='string'||!['watch','skip','buy','sell'].includes(action)||!text(b.note,500))
   return json({status:'invalid'},400);
  const trade=action==='buy'||action==='sell';
  const positive=(v:unknown)=>typeof v==='string'&&/^\d{1,9}(?:\.\d{1,6})?$/.test(v)&&Number(v)>0;
  if(trade&&(!validPortfolioDate(b.executionDate)||!positive(b.quantity)||!positive(b.price)))return json({status:'invalid'},400);
  const added=await request(e,'/rest/v1/rpc/add_portfolio_daily_event',token,'POST',{
   p_event_id:b.eventId,p_day:b.day,p_account:holding.account,p_symbol:holding.symbol,p_action:action,p_note:b.note,
   p_execution_date:trade?b.executionDate:null,p_execution_quantity:trade?b.quantity:null,p_execution_price:trade?b.price:null
  });
  return json({status:added?'saved':'already-saved'});
 }
 if(path==='portfolio-openai'){
  if(!await portfolioResearchAccess(e,token,u.id))return json(restrictedPortfolioModel,403);
  if(r.method==='GET')return json(await portfolioModelConfiguration(e,token));
  const change=await body(r), action=change.p_action;
  if(action!=='remove'&&action!=='save')return json({status:'invalid'},400);
  if(action==='save'&&!portfolioKeyEncryptionReady(e.PORTFOLIO_OPENAI_ENCRYPTION))return json({status:'unavailable'},503);
  let ciphertext;
  if(action==='save'){
   const key=typeof change.key==='string'?change.key.trim():'';
   if(!validPortfolioApiKey(key))return json({status:'invalid-key'},400);
   ciphertext=await sealPortfolioApiKey(e.PORTFOLIO_OPENAI_ENCRYPTION,u.id,key);
  }
  await request(e,portfolioConnectionRpc,token,'POST',{p_action:action,...(ciphertext?{p_ciphertext:ciphertext}:{})});
  return json(await portfolioModelConfiguration(e,token));
 }
 if(path==='portfolio'){
  const now=new Date(),today=portfolioDate(now);
  if(r.method==='GET'){
   const positions=await request(e,'/rest/v1/rpc/member_portfolio',token,'POST',{});
   return json(await portfolioData(e,token,u.id,positions,now));
  }
  const data=await body(r),remove=data?.operation==='remove';
  let changes;
  try{
   if(!['save','remove'].includes(data?.operation as string)||!Array.isArray(data.changes)||data.changes.length<1||data.changes.length>portfolioLimit||(remove&&data.changes.length!==1))throw Error();
   changes=data.changes.map(change=>{
    const expected=change?.expected_revision??null;
    if((expected!==null&&!id(expected))||(remove&&expected===null))throw Error();
    return {...(remove?validatePositionKey(change):validatePosition(change,today)),expected_revision:expected};
   });
   if(new Set(changes.map(portfolioKey)).size!==changes.length)throw Error();
  }catch{throw new HttpError(400,'Invalid portfolio changes / 持倉格式不正確。');}
  const result=await request(e,'/rest/v1/rpc/change_member_portfolio',token,'POST',{p_changes:changes,p_remove:remove});
  const payload=Array.isArray(result.positions)?await portfolioData(e,token,u.id,result.positions,now):{today};
  return json({status:result.status,...payload},result.status==='saved'?200:409);
 }
 if(path==='portfolio-ai'&&r.method==='GET'){
  if(!await portfolioResearchAccess(e,token,u.id))return json(restrictedPortfolioModel,403);
  let key;
  try{key=validatePositionKey({account:'Evidence',market:url.searchParams.get('market'),symbol:url.searchParams.get('symbol')});}
  catch{throw new HttpError(400,'Invalid instrument / 標的格式無效。');}
  const review=await request(e,'/rest/v1/rpc/portfolio_latest_member_review',token,'POST',{
   p_market:key.market,p_symbol:key.symbol,p_locale:url.searchParams.get('locale')==='zh-hant'?'zh-hant':'en'
  });
  return json({review});
 }
 if(path==='portfolio-ai'&&r.method==='POST'){
  const ai=await portfolioModelAccess(e,token,u.id);
  if(ai.status==='restricted')return json(restrictedPortfolioModel,403);
  if(!ai.model)return json({status:'not-configured'},503);
  const b=await body(r);
  let key;
  try{key=validatePositionKey({account:'Evidence',market:b.market,symbol:b.symbol});}catch{throw new HttpError(400,'Invalid instrument / 標的格式無效。');}
  const positions=await request(e,'/rest/v1/rpc/member_portfolio',token,'POST',{});
  const held=positions.some((row:any)=>row.symbol===key.symbol&&row.market===key.market);
  if(!held){
   const state=key.market===watchMarket(key.symbol) ? await request(e,`/rest/v1/research_state?user_id=eq.${u.id}&select=payload`,token) : [];
   const watch=state[0]?.payload?.watchlist;
   if(!Array.isArray(watch)||!watch.includes(key.symbol))throw new HttpError(404,'Instrument not in holdings or watchlist / 持倉或觀察清單中沒有此標的。');
  }
  async function saveReview(result:{status:string}) {
   if(!['reviewed','web-reviewed'].includes(result.status))return json(result);
   const savedAt=await request(e,'/rest/v1/rpc/portfolio_save_member_review',token,'POST',{
    p_market:key.market,p_symbol:key.symbol,p_locale:b.locale==='zh-hant'?'zh-hant':'en',p_review:result
   }).catch(()=>null);
   return json({...result,savedAt});
  }
  if(ai.personal==='connected'){
   const claimed=await request(e,portfolioConnectionRpc,token,'POST',{p_action:'claim'});
   if(claimed.status==='rate-limited')return json({status:'rate-limited'},429,{'Retry-After':'45'});
   if(claimed.status!=='ready')return json({status:'not-configured'},503);
   try{
    const credential=await openPortfolioApiKey(e.PORTFOLIO_OPENAI_ENCRYPTION,u.id,claimed.envelope);
    const result=await requestMemberPortfolioReview({key:credential,market:key.market,symbol:key.symbol,locale:b.locale});
    return await saveReview(result);
   }catch{return json({status:'key-unavailable'},503);}
  }
  const [evidence]=portfolioEvidence([key],{feed:researchFeed,quarterly});
  if(evidence.scope!=='current'||!evidence.latestQuarterEnd)return json({status:'insufficient',model:ai.model});
  try{
   const facts=publicModelEvidence(evidence,{quarterly,equities});
   return await saveReview(await cachedPortfolioModel(e,url.origin,ai.model,facts));
  }catch{return json({status:'unavailable',model:ai.model},503);}
 }

 if(path==='action-review'&&r.method==='GET'){
  if(profile.role!=='admin'&&(await membership(e,token,u.id)).plan==='free')throw new HttpError(403,'Research membership required / 此功能需 Research 會員。');
  const rows=await request(e,`/rest/v1/research_state?user_id=eq.${u.id}&select=payload`,token);
  const state=rows[0]?.payload||{watchlist:[],saved:[]},config=await actionConfig(e),review=buildActionReview({watchlist:state.watchlist||[],companies:equities.companies,config,retrievedAt:equities.retrievedAt});
  return json({...review,outcomeTracking:await actionLearningStatus(e)});
 }
 if(path==='research-benchmark'&&r.method==='GET'){
  const access=await membership(e,token,u.id);if(access.plan==='free')throw new HttpError(403,'Research membership required / 此功能需 Research 會員。');
  const symbols=(url.searchParams.get('symbols')||'').split(',').map(s=>s.trim().toUpperCase()).filter(Boolean),allowed=new Set([...equities.companies.map((x:any)=>x.symbol),...ETFS.map(x=>x.symbol)]);
  if(symbols.length<1||symbols.length>9||new Set(symbols).size!==symbols.length||symbols.some(s=>!allowed.has(s)))throw new HttpError(400,'Invalid benchmark comparison scope / 大盤比較範圍無效。');
  if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)return json({connected:false,rows:[],reason:'approved_market_history_not_connected'});
  try{
   const inFilter='('+symbols.map(s=>encodeURIComponent(s)).join(',')+')';
   const rows=await request(e,`/rest/v1/action_market_observations?select=symbol,session_date,adjusted_close,currency,source,source_url,retrieved_at,quality_status,rights_status&symbol=in.${inFilter}&quality_status=eq.verified&rights_status=eq.approved&order=session_date.asc&limit=5000`,undefined,'GET',undefined,true);
   return json({connected:true,rows,symbols});
  }catch{return json({connected:false,rows:[],reason:'approved_market_history_unavailable'});}
 }
 if(path==='research-warehouse-status'&&r.method==='GET'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  const snapshot={financialCoverage:stockDataCoverage(quarterly)};
  const offline=(reason:string)=>json({...snapshot,warehouseRead:reason,datasets:[],runs:[]});
  if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)return offline('unconfigured');
  try{
  const [datasets,runs]=await Promise.all([request(e,'/rest/v1/ops_dataset_status?select=dataset_key,domain,status,record_count,coverage_start,coverage_end,last_retrieved_at,rights_status,source_keys,notes,updated_at&order=domain.asc,dataset_key.asc',undefined,'GET',undefined,true),request(e,'/rest/v1/ops_ingestion_runs?select=dataset_key,started_at,completed_at,status,record_count,details&dataset_key=eq.research_warehouse_full&order=started_at.desc&limit=5',undefined,'GET',undefined,true)]);
   if(!Array.isArray(datasets)||!datasets.length||!Array.isArray(runs))return offline('unavailable');
   return json({...snapshot,datasets,runs,warehouseRead:'available'});
  }catch{return offline('unavailable')}
 }
 if(path==='research-warehouse-sync'&&r.method==='POST'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  return json(await syncResearchWarehouse(e));
 }
 if(path==='action-learning-status'&&r.method==='GET'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  return json(await actionLearningStatus(e));
 }
 if(path==='action-market-import'&&r.method==='POST'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)throw new HttpError(503,'AI 模型研究資料庫尚未連接。');
  let imported;try{imported=validateMarketImport(await body(r));}catch(err){throw new HttpError(400,err instanceof Error?err.message:'Invalid market observations');}
  await request(e,'/rest/v1/action_market_observations?on_conflict=symbol,session_date,source',undefined,'POST',imported.records,true);
  return json({ok:true,count:imported.records.length,rightsStatus:imported.rightsStatus,qualityStatus:imported.qualityStatus});
 }
 if(path==='action-learning-run'&&r.method==='POST'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  return json(await runDailyActionLearning(e));
 }
 if(path==='action-models'){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  if(r.method==='GET')return json({config:await actionConfig(e)});
  if(r.method==='POST'){
   if(!e.LAB_SUPABASE_URL||!e.LAB_SUPABASE_SERVICE_KEY)throw new HttpError(503,'AI 模型研究資料庫尚未連接。');
   let config;try{config=normalizeActionConfig(await body(r));}catch(err){throw new HttpError(400,err instanceof Error?err.message:'Invalid model configuration');}
   const current=await request(e,'/rest/v1/action_model_configs?select=version&order=version.desc&limit=1',undefined,'GET',undefined,true);
   const baseVersion=Number(current[0]?.version)||0;
   if(config.mode==='released'){
    const evaluations=await request(e,`/rest/v1/action_model_evaluations?select=model_id,horizon_days,sample_count,hit_rate,avg_excess_return,details&config_version=eq.${baseVersion}&horizon_days=eq.90&limit=100`,undefined,'GET',undefined,true);
    const gate=releaseReadiness(evaluations,config);
    if(!gate.ready)throw new HttpError(409,'Released mode requires benchmark-adjusted 90-day evidence across enough dates, symbols and samples / 正式發布需具備足夠日期、標的與樣本的 90 天基準調整證據。');
   }
   const nextVersion=baseVersion+1;config={...config,version:nextVersion,updatedAt:new Date().toISOString()};
   await request(e,'/rest/v1/action_model_configs',undefined,'POST',{version:nextVersion,mode:config.mode,config,created_by:u.id},true);
   return json({config});
  }
 }
 if(path.startsWith('us-lottery/')&&r.method==='GET'){const datasets:Record<string,unknown>={powerball:usPowerball,megamillions:usMegaMillions};const d=datasets[path.slice(11)];if(!d)throw new HttpError(404,'找不到此美國彩種。');return json(d);}
 if(path.startsWith('lottery/')&&r.method==='GET'){const datasets:Record<string,unknown>={lotto649:lotto,superlotto638:power,daily539:daily};const d=datasets[path.slice(8)];if(!d)throw new HttpError(404,'找不到此彩種。');return json(d);}
 if(['quarterly-data','research-data','research-state','research-evidence','news-events','pro-tools'].includes(path)){
  const access=await membership(e,token,u.id);
  if(access.plan==='free')throw new HttpError(403,'Research membership required / 此功能需 Research 會員。');
  if(path==='pro-tools'){if(access.plan!=='pro')throw new HttpError(403,'Pro membership required / 此功能需 Pro 會員。');throw new HttpError(503,'Pro tools are not released / 進階工具尚未發布。');}
  if(path==='news-events'&&r.method==='GET'){
   let q;try{q=newsQuery(url.searchParams,equities.companies.map(c=>c.symbol))}catch{throw new HttpError(400,'Invalid news filter / 事件篩選無效。')}
   let filter='';if(q.symbol!=='all'){const links=await request(e,`/rest/v1/evidence_document_entities?symbol=eq.${q.symbol}&select=document_id&limit=1000`,undefined,'GET',undefined,true);const ids=links.map((x:any)=>x.document_id).filter((id:string)=>/^[a-f0-9]{64}$/.test(id));if(!ids.length)return json({documents:[],hasMore:false,page:q.page});filter='&id=in.('+ids.join(',')+')';}
   const rows=await request(e,`/rest/v1/evidence_documents?select=id,canonical_url,title,summary,published_on,event_on,first_seen_at,retrieved_at&kind=eq.filing&order=published_on.desc,id.asc&limit=21&offset=${q.page*20}${filter}`,undefined,'GET',undefined,true);
   const docs=rows.slice(0,20),ids=docs.map((x:any)=>x.id).filter((id:string)=>/^[a-f0-9]{64}$/.test(id));
   const links=ids.length?await request(e,'/rest/v1/evidence_document_entities?select=document_id,symbol&document_id=in.('+ids.join(',')+')',undefined,'GET',undefined,true):[];
   return json({documents:docs.map((d:any)=>({id:d.id,url:safeSECLink(d.canonical_url),title:d.title,summary:d.summary,publishedOn:d.published_on,eventOn:d.event_on,firstSeenAt:d.first_seen_at,retrievedAt:d.retrieved_at,symbols:links.filter((x:any)=>x.document_id===d.id).map((x:any)=>x.symbol)})),hasMore:rows.length>20,page:q.page});
  }
  if(path==='research-evidence'&&r.method==='GET'){const [documents,observations,runs]=await Promise.all([request(e,'/rest/v1/evidence_documents?select=id,canonical_url,title,summary,kind,published_on,first_seen_at&order=published_on.desc&limit=12',undefined,'GET',undefined,true),request(e,'/rest/v1/evidence_filing_observations?select=document_id,symbol,form,category,first_observed_at,backfill&order=first_observed_at.desc&limit=30',undefined,'GET',undefined,true),request(e,'/rest/v1/ops_ingestion_runs?select=completed_at,record_count,details&dataset_key=eq.research_warehouse_full&order=started_at.desc&limit=1',undefined,'GET',undefined,true)]);return json({documents,observations,ingestion:runs[0]?{recorded_at:runs[0].completed_at,retrieved_at:runs[0].completed_at,company_count:equities.companies.length}:null,socialStatus:'not_connected',sentimentStatus:'not_validated'});}
  if(path==='quarterly-data'&&r.method==='GET')return json(quarterly);
  if(path==='research-data'&&r.method==='GET')return json(equities);
  if(path==='research-state'&&r.method==='GET'){const rows=await request(e,`/rest/v1/research_state?user_id=eq.${u.id}&select=payload`,token);return json({state:rows[0]?.payload||{watchlist:[],saved:[]},access});}
  if(path==='research-state'&&r.method==='POST'){let value;try{value=validateResearchState(await body(r),access.plan);}catch{throw new HttpError(400,'Invalid research state or plan limit / 條件格式不正確或超過方案上限。');}await request(e,'/rest/v1/research_state',token,'POST',{user_id:u.id,payload:value});return json({state:value,access});}
  throw new HttpError(405,'不支援此方法。');
 }
 if(path==='members'&&r.method==='GET'){if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');const members=await request(e,'/rest/v1/profiles?select=email,role,verified',token) as {email:string;role:string;verified:boolean}[];return json({members});}
 if(!path.startsWith('workspace/')||r.method!=='POST')throw new HttpError(404,'找不到此功能。');
 const action=path.slice(10),b=await body(r);
 if(action==='budget'){if(!validInt(b.budget,0,1000000))throw new HttpError(400,'預算必須為有效整數。');await request(e,`/rest/v1/profiles?id=eq.${u.id}`,token,'PATCH',{monthly_budget:b.budget});profile.monthly_budget=b.budget as number;}
 else if(action==='plan'){
  const g=GAMES[b.game as Game];const nums=b.numbers as number[][];
  if(!id(b.id)||!g||!validInt(b.budget,1,1000000)||!Array.isArray(nums)||nums.length<1||nums.length>100||nums.length*g.price>(b.budget as number)||!text(b.note,200))throw new HttpError(400,'規劃資料不正確。');
  const seen=new Set<string>();for(const ns of nums){if(!Array.isArray(ns)||ns.length!==g.count+(g.second?1:0)||!ns.slice(0,g.count).every(n=>validInt(n,1,g.max))||new Set(ns.slice(0,g.count)).size!==g.count||g.second&&!validInt(ns[g.count],1,g.second))throw new HttpError(400,'號碼組合不合法。');const key=[...ns.slice(0,g.count)].sort((a,b)=>a-b).join(',')+':'+(g.second?ns[g.count]:'');if(seen.has(key))throw new HttpError(400,'號碼組合重複。');seen.add(key);}
  const p:Plan={id:b.id as string,game:b.game as Game,budget:b.budget as number,numbers:nums,note:b.note as string,created:new Date().toISOString()};await request(e,'/rest/v1/plans',token,'POST',{id:p.id,user_id:u.id,payload:p});
 }
 else if(action==='record'){
  if(!id(b.id)||!GAMES[b.game as Game]||typeof b.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||new Date(b.date).toISOString().slice(0,10)!==b.date||!validInt(b.cost,1,1000000000)||!validInt(b.prize,0,1000000000)||!text(b.note,200))throw new HttpError(400,'紀錄資料不正確。');
  const p:RecordItem={id:b.id as string,date:b.date,game:b.game as Game,cost:b.cost as number,prize:b.prize as number,note:b.note as string};await request(e,'/rest/v1/records',token,'POST',{id:p.id,user_id:u.id,payload:p});
 }
 else if(action==='delete-record'){if(!id(b.id))throw new HttpError(400,'無效的紀錄。');await request(e,`/rest/v1/records?id=eq.${b.id}&user_id=eq.${u.id}`,token,'DELETE');}
 else if(['article','run','validate-run','publish-run'].includes(action)){
  if(profile.role!=='admin')throw new HttpError(403,'此操作限管理員。');
  if(action==='article'){if(!id(b.id)||!text(b.title,160)||!(b.title as string).trim()||!text(b.body,10000)||!(b.body as string).trim()||typeof b.published!=='boolean')throw new HttpError(400,'文章內容不正確。');const p:Article={id:b.id as string,title:b.title as string,body:b.body as string,published:b.published};await request(e,'/rest/v1/articles',token,'POST',{id:p.id,payload:p});}
  else if(action==='run'){const report=validateReport(b);if(text(b.filename,255))report.filename=b.filename as string;if(typeof b.sha256==='string'&&/^[0-9a-f]{64}$/.test(b.sha256))report.sha256=b.sha256;await request(e,'/rest/v1/rpc/mutate_lab',undefined,'POST',{action,payload:report,actor:u.id},true);}
  else {if(!id(b.id))throw new HttpError(400,'實驗版本不正確。');await request(e,'/rest/v1/rpc/mutate_lab',undefined,'POST',{action,payload:{id:b.id},actor:u.id},true);}
 }else throw new HttpError(404,'找不到此操作。');
 return json({workspace:await loadWorkspace(e,token,u.id,profile)});
 }catch(err){return json({error:err instanceof HttpError?err.message:'服務暫時無法完成操作。'},err instanceof HttpError?err.status:500);}}
export default {async scheduled(controller:any,e:Env,ctx:any){ctx.waitUntil((async()=>{
 const scheduledAt=new Date(controller?.scheduledTime??Date.now());
 const operation=scheduledOperation(controller?.cron,scheduledAt);
 if(operation==='valuation'||operation==='valuation-batch'){
  if(!(operation==='valuation-batch'?isPortfolioValuationBatchSchedule(scheduledAt):isPortfolioValuationSchedule(scheduledAt)))return;
  try {
   const receipt=await collectPortfolioValuations(e,fetch);
   if(receipt.status==='awaiting-configuration')throw Error('collector-configuration-missing');
   console.log(JSON.stringify({event:'portfolio_valuation_collection',scheduledAt:scheduledAt.toISOString(),...receipt}));
  }catch(error){
   const known=['valuation-day','valuation-cutoff','valuation-scope','valuation-sessions','valuation-receipt',
    'valuation-readback','collector-configuration-missing','collector-authorization-failed','database-rpc-unavailable','database-http'];
   const reason=error instanceof CollectionDatabaseError||error instanceof Error&&known.includes(error.message)?error.message:'valuation-upstream-failure';
   console.error(JSON.stringify({event:'portfolio_valuation_collection',scheduledAt:scheduledAt.toISOString(),status:'failed',reason}));
   throw Error('Daily portfolio valuation collection failed');
  }
  return;
 }
 if(operation==='official-news'||controller?.cron===OFFICIAL_COMPANY_NEWS_CRON){
  try {
   const receipt=await collectOfficialCompanyNews(e,fetch,scheduledAt);
   if(receipt.status==='awaiting-configuration')throw Error('collector-configuration-missing');
   console.log(JSON.stringify({event:'official_company_news',triggeredAt:scheduledAt.toISOString(),...receipt}));
   if(receipt.status==='unavailable')throw Error('all-sources-unavailable');
  }catch(err){
   const reasons=['collector-configuration-missing','collector-authorization-failed','all-sources-unavailable','database-http',
    'database-rpc-unavailable','database-receipt','database-slot-readback','database-daily-checks-readback','invalid-collection-slot'];
   const diagnostic=err instanceof CollectionDatabaseError?{operation:err.operation,httpStatus:err.status,transport:err.kind}:{};
   const reason=err instanceof CollectionDatabaseError||err instanceof Error&&reasons.includes(err.message)?err.message:'collection-failed';
   console.error(JSON.stringify({event:'official_company_news',triggeredAt:scheduledAt.toISOString(),status:'failed',reason,...diagnostic}));
   throw Error(`Official company news collection failed: ${reason}`);
  }
  return;
 }
 if(!operation)return;
 if(operation==='daily-collection'){
  const jobs=[['shared_close_snapshot',collectSharedCloses(e,scheduledAt)],['portfolio_daily_collection',collectPortfolioDaily(e)],['portfolio_ai_market_history',collectPortfolioAiHistory(e)]] as const;
  await Promise.all(jobs.map(async ([event,job])=>{
   try {console.log(JSON.stringify({event,...await job}));}
   catch {console.error(JSON.stringify({event,status:'failed'}));}
  }));
 }
 try{await syncResearchWarehouse(e);}catch(err){console.error(JSON.stringify({event:'research_warehouse_sync',status:'failed',reason:safeScheduledError(err)}));}if(operation==='action-learning'){try{await runDailyActionLearning(e);}catch(err){console.error(JSON.stringify({event:'action_learning',status:'failed',reason:'action_learning_run_failed'}));}}})());},async fetch(r:Request,e:Env){const pathname=new URL(r.url).pathname;if(pathname==='/api/qa-venues'&&new URL(r.url).hostname.endsWith('.workers.dev')){
 const sources=[
 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes',
 'https://www.tpex.org.tw/web/stock/aftertrading/otc_quotes_no1430/stk_wn1430_result.php?l=zh-tw&o=data&se=EW',
 'https://openapi.twse.com.tw/v1/exchangeReport/BWIBBU_ALL',
 'https://www.twse.com.tw/rwd/zh/afterTrading/BWIBBU_d?response=open_data',
 'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_peratio_analysis',
 'https://www.tpex.org.tw/web/stock/aftertrading/peratio_analysis/pera_result.php?l=zh-tw&o=data'
 ];
 const checks=await Promise.all(sources.map(async(src,i)=>{
 try{const res=await fetch(src,{headers:{Accept:i%2?'text/csv':'application/json'},redirect:'manual',signal:AbortSignal.timeout(18000),cf:{cacheTtl:1800,cacheEverything:true}});
 const content=await res.text();
 const info=['Source '+(i+1),String(res.status),res.headers.get('content-type'),content.length];
 try{const rows=JSON.parse(content);if(Array.isArray(rows))info.push(rows.length,Object.keys(rows[0]||{}).join(' '),String(rows[0]?.Date),rows.filter(x=>x.Date==='1151224').length)}
 catch{info.push(content.split('\n')[0].slice(0,135),content.split('\n')[1]?.slice(0,12))}
 return info.join(' / ').replace(/[<>&]/g,' ')
 }catch{return 'Source '+(i+1)+' network unavailable'}
 }));
 return new Response('<!doctype html><meta charset="UTF-8"><title>QuantPath Labs · Exchange QA</title><h1>Exchange schema checks</h1>'+checks.map(c=>'<p>'+c+'</p>').join(''),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public,max-age=1200','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}})
}if(pathname.startsWith('/data/'))return json({error:'Use the authenticated API / 請使用會員工具。'},404);if(pathname.startsWith('/api/'))return handleApi(r,e);if(pathname.startsWith(ARTICLE_ARCHIVE_ASSET_ROOT))return new Response('Not found',{status:404});
 const url=new URL(r.url),archiveAsset=articleArchiveAsset(url);
 const assetRequest=archiveAsset?new Request(new URL(archiveAsset,url.origin),r):r;
 const res=await e.ASSETS.fetch(assetRequest);const h=new Headers(res.headers);h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','strict-origin-when-cross-origin');h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');h.set('Content-Security-Policy',"default-src 'self'; script-src 'self' https://www.googletagmanager.com https://static.cloudflareinsights.com/beacon.min.js https://static.cloudflareinsights.com/beacon.min.js/; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://www.google-analytics.com; font-src 'self'; connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://www.googletagmanager.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");return new Response(res.body,{status:res.status,headers:h});}};
