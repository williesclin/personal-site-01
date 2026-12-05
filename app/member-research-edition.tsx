'use client';

import {useEffect, useId, useRef, useState, type MouseEvent, type ReactNode} from 'react';
import {actionHref} from './portfolio-action-view.mjs';
import {validPortfolioDate} from './portfolio.mjs';
import {editionSections,memberEditionHref,memberHoldingReviewHref,memberReviewReturnHref,nextPendingHolding,readMemberEditionRoute} from './member-edition-links.mjs';
import {memberReportHref,memberReportReturnHref,readMemberReportRoute} from './member-report-route.mjs';
import {memberReportKinds as kinds,memberReportShortfall,memberReportType} from './member-report-availability.mjs';
import {researchEditionCopy} from './research-edition-copy.mjs';
import {reportTopics,researchLanguageNames} from './research-edition-public.mjs';
import {memberDashboardCopy} from './member-dashboard-i18n.mjs';
import {bilingualWorkspaceLocale,memberPublicHref,workspaceHref} from './workspace-locale.mjs';
import {EditionComparison} from './edition-comparison';
import './member-research-edition.css';

const en = {
 title:'Daily research edition', day:'Edition date in Taipei', saved:'Saved edition', loading:'Loading the research edition…',
 unavailable:'The research edition is temporarily unavailable.', restricted:'Daily editions are available with Research or Pro access.',
 missing:'No research edition has been prepared for this date.', retry:'Try again',
 refresh:'Check for newly published reports', refreshing:'Checking for newly published reports…',
 prepare:'Prepare today’s review list', preparing:'Preparing the review list…', history:'Edition history',
 today:'Today’s edition', open:'Open daily research', held:'Holding reviews', discovery:'Research outside your holdings',
 allocated:'Holdings selected', completed:'Reviews completed', researchCount:'Reports available', pending:'Awaiting review',
 complete:'Review saved', holdingEmpty:'There are no eligible holdings in this edition.',
 allComplete:'There are no pending holding reviews.', notSelected:'This holding is not in today’s review list.',
 returnToPending:'Back to pending reviews', nextHolding:'Next pending holding', holdingOverview:'View holding and valuation',
 returnToHoldings:'Back to holding reviews',
 syncing:'Checking saved review progress…', syncFailed:'The latest progress could not be confirmed. Showing the last loaded counts.',
 savedPending:'The analysis was saved. Today’s review is still pending a qualifying result.',
 viewHoldings:'View list', viewCompleted:'View progress', viewReports:'View reports',
 noCompleted:'No holding reviews have been completed for this date.',
 showHoldings:'View all selected holdings',
 all:'All', stock:'Individual stocks', fund:'ETFs and ETPs', market:'Market analysis',
 filters:'Filter reports by type', more:'View all available reports', fewer:'Show fewer reports',
 deepResearch:'Deep research', deepTopics:'Deep research by topic',
 unfilledByPool:'Too few reports published', unfilledByHoldings:'Excluded because already held',
 awaitingSelection:'Published reports awaiting inclusion', historicalSelection:'Published reports outside the saved edition',
 reasonUnknown:'The reason for missing reports is unavailable.',
 noReports:'There are no verified reports of this type in this edition.', source:'Sources',
 next:'Check next', evidenceDate:'Evidence date', reviewDate:'Review as of', published:'Published',
 savedAt:'Saved at', captured:'Holdings captured', inLanguage:'Content language', taipei:'Taipei',
 holdingDetails:'Open holding review', reportDetails:'Read research details', filings:'SEC filings',
 reportMissing:'This report is unavailable in the saved edition.', returnToReports:'Back to the study list',
 scheduled:'Scheduled', awaitingEvidence:'Evidence pending', failed:'Review failed', lastAttempt:'Last attempt',
};
const copy = {
 en,
 'zh-hant':{
  title:'每日研究',day:'研究日期（台北）',saved:'已存研究批次',loading:'正在讀取每日研究…',
  unavailable:'每日研究暫時無法讀取。',restricted:'每日研究開放給 Research 或 Pro 會員。',
  missing:'這個日期尚未建立每日研究。',retry:'重試',refresh:'核對新發布報告',refreshing:'正在核對新發布報告…',
  prepare:'建立今日複核名單',preparing:'正在建立複核名單…',history:'研究歷史',
  today:'今日研究',open:'查看每日研究',held:'持倉複核',discovery:'持倉以外研究',
  allocated:'已選持倉',completed:'已完成複核',researchCount:'可讀報告',pending:'待複核',complete:'複核已存',holdingEmpty:'本期沒有符合條件的持倉。',
  allComplete:'本期已無待複核的持倉。',notSelected:'這檔標的不在今日複核名單中。',
  returnToPending:'返回待複核清單',nextHolding:'下一檔待複核',holdingOverview:'查看持倉與估值',
  returnToHoldings:'返回持倉複核',
  syncing:'正在核對已存複核進度…',syncFailed:'暫時無法核對最新進度，目前顯示上次讀到的筆數。',
  savedPending:'查證已儲存，今日複核仍待符合條件的查證結果。',
  viewHoldings:'查看名單',viewCompleted:'查看進度',viewReports:'查看報告',
  noCompleted:'這一天還沒有完成的持倉複核。',showHoldings:'查看全部已選持倉',
  all:'全部',stock:'個股',fund:'ETF／ETP',market:'市場分析',
  filters:'依研究類型篩選',more:'查看全部可讀報告',fewer:'收合報告',
  deepResearch:'深度研究',deepTopics:'依主題瀏覽深度研究',
  unfilledByPool:'已發布報告不足',unfilledByHoldings:'排除已持有標的',
  awaitingSelection:'有新報告待納入',historicalSelection:'已發布但未納入該日研究',
  reasonUnknown:'暫時無法確認報告缺額原因。',
  noReports:'本期尚無這類已查核報告。',source:'資料來源',next:'下一個核對點',
  evidenceDate:'資料日期',reviewDate:'查核基準日',published:'發布',savedAt:'入庫時間',captured:'持倉快照時間',
  inLanguage:'本文語言',taipei:'台北',holdingDetails:'開啟持倉研究',reportDetails:'閱讀研究明細',filings:'SEC 申報',
  reportMissing:'這個已存研究批次沒有可讀取的這篇報告。',returnToReports:'返回研究清單',
  scheduled:'已排定',awaitingEvidence:'待補查證',failed:'覆核失敗',lastAttempt:'最近嘗試',
 },
 ja:{
  title:'日次リサーチ',day:'リサーチ日（台北）',saved:'保存済みのリサーチ',loading:'日次リサーチを読み込み中…',
  unavailable:'日次リサーチを一時的に表示できません。',restricted:'日次リサーチは Research または Pro 会員が利用できます。',
  missing:'この日のリサーチはまだ作成されていません。',retry:'再試行',
  refresh:'新たに公開されたレポートを確認',refreshing:'公開されたレポートを確認中…',
  prepare:'本日の確認リストを作成',preparing:'確認リストを作成中…',history:'リサーチ履歴',
  today:'本日のリサーチ',open:'日次リサーチを開く',held:'保有銘柄の確認',discovery:'保有銘柄以外のリサーチ',
  allocated:'選定済みの保有銘柄',completed:'確認済み',researchCount:'閲覧可能なレポート',pending:'確認待ち',complete:'確認結果を保存済み',holdingEmpty:'今回の対象となる保有銘柄はありません。',
  allComplete:'確認待ちの保有銘柄はありません。',notSelected:'この銘柄は本日の確認リストに含まれていません。',
  returnToPending:'確認待ちの一覧に戻る',nextHolding:'次の確認待ち銘柄',holdingOverview:'保有銘柄と評価額を見る',
  returnToHoldings:'保有銘柄の確認に戻る',
  syncing:'保存済みの確認状況を取得中…',syncFailed:'最新の状況を確認できません。前回取得した件数を表示しています。',
  savedPending:'分析を保存しました。本日の確認完了には要件を満たす結果が必要です。',
  viewHoldings:'一覧を見る',viewCompleted:'進捗を見る',viewReports:'レポートを見る',
  noCompleted:'この日の保有銘柄の確認はまだ完了していません。',showHoldings:'選定済みの保有銘柄をすべて見る',
  all:'すべて',stock:'個別株',fund:'ETF／ETP',market:'市場分析',
  filters:'レポートの種類で絞り込む',more:'閲覧可能なレポートをすべて見る',fewer:'表示を減らす',
  deepResearch:'詳細リサーチ',deepTopics:'詳細リサーチをテーマ別に閲覧',
  unfilledByPool:'公開レポートが不足',unfilledByHoldings:'保有銘柄のため対象外',
  awaitingSelection:'公開済み・追加待ち',historicalSelection:'公開済み・当日の保存版には未収録',
  reasonUnknown:'レポートが不足している理由を確認できません。',
  noReports:'今回、この種類の確認済みレポートはありません。',source:'出典',next:'次の確認事項',
  evidenceDate:'データ日付',reviewDate:'確認基準日',published:'公開',savedAt:'保存日時',captured:'保有銘柄の取得日時',
  inLanguage:'本文の言語',taipei:'台北',holdingDetails:'保有銘柄のリサーチを開く',reportDetails:'リサーチの詳細を読む',filings:'SEC 提出書類',
  reportMissing:'保存済みのリサーチにこのレポートは見つかりません。',returnToReports:'リサーチ一覧に戻る',
  scheduled:'予定済み',awaitingEvidence:'根拠の確認待ち',failed:'確認に失敗',lastAttempt:'最終試行',
 },
 ko:{
  title:'일일 리서치',day:'리서치 날짜（타이베이）',saved:'저장된 리서치',loading:'일일 리서치를 불러오는 중…',
  unavailable:'현재 일일 리서치를 불러올 수 없습니다.',restricted:'일일 리서치는 Research 또는 Pro 회원이 이용할 수 있습니다.',
  missing:'이 날짜의 리서치가 아직 생성되지 않았습니다.',retry:'다시 시도',
  refresh:'새로 공개된 보고서 확인',refreshing:'새로 공개된 보고서를 확인 중…',
  prepare:'오늘의 검토 목록 생성',preparing:'검토 목록을 만드는 중…',history:'리서치 기록',
  today:'오늘의 리서치',open:'일일 리서치 열기',held:'보유 종목 검토',discovery:'미보유 종목 및 시장 리서치',
  allocated:'선정한 보유 종목',completed:'완료한 검토',researchCount:'열람 가능한 보고서',pending:'검토 대기',complete:'검토 결과 저장 완료',holdingEmpty:'이번 회차에 해당하는 보유 종목이 없습니다.',
  allComplete:'검토 대기 중인 보유 종목이 없습니다.',notSelected:'이 종목은 오늘의 검토 목록에 없습니다.',
  returnToPending:'검토 대기 목록으로 돌아가기',nextHolding:'다음 검토 대기 종목',holdingOverview:'보유 종목과 가치 평가 보기',
  returnToHoldings:'보유 종목 검토로 돌아가기',
  syncing:'저장한 검토 진행 상황을 확인 중…',syncFailed:'최신 진행 상황을 확인할 수 없어 마지막으로 불러온 수를 표시합니다.',
  savedPending:'분석을 저장했습니다. 오늘의 검토를 완료하려면 요건에 맞는 결과가 필요합니다.',
  viewHoldings:'목록 보기',viewCompleted:'진행 상태 보기',viewReports:'보고서 보기',
  noCompleted:'이 날짜에 완료된 보유 종목 검토가 없습니다.',showHoldings:'선정한 보유 종목 모두 보기',
  all:'전체',stock:'개별 주식',fund:'ETF／ETP',market:'시장 분석',
  filters:'보고서 유형별로 필터링',more:'열람 가능한 보고서 모두 보기',fewer:'보고서 접기',
  deepResearch:'심층 리서치',deepTopics:'주제별 심층 리서치',
  unfilledByPool:'공개 보고서 부족',unfilledByHoldings:'이미 보유한 종목이라 제외',
  awaitingSelection:'공개된 보고서 추가 대기',historicalSelection:'공개되었으나 해당 날짜의 저장판에는 미포함',
  reasonUnknown:'보고서가 부족한 이유를 확인할 수 없습니다.',
  noReports:'이번 회차에 이 유형으로 검증된 보고서가 없습니다.',source:'출처',next:'다음 확인 항목',
  evidenceDate:'데이터 기준일',reviewDate:'검토 기준일',published:'공개',savedAt:'저장 시각',captured:'보유 종목 기록 시각',
  inLanguage:'본문 언어',taipei:'타이베이',holdingDetails:'보유 종목 리서치 열기',reportDetails:'리서치 상세 보기',filings:'SEC 공시',
  reportMissing:'저장된 리서치에서 이 보고서를 찾을 수 없습니다.',returnToReports:'리서치 목록으로 돌아가기',
  scheduled:'예약됨',awaitingEvidence:'근거 확인 대기',failed:'검토 실패',lastAttempt:'최근 시도',
 },
 es:{
  title:'Análisis diario',day:'Fecha de la edición en Taipéi',saved:'Edición guardada',loading:'Cargando el análisis diario…',
  unavailable:'El análisis diario no está disponible temporalmente.',restricted:'Las ediciones diarias están disponibles para los miembros Research o Pro.',
  missing:'Todavía no se ha preparado una edición para esta fecha.',retry:'Reintentar',
  refresh:'Buscar nuevos informes publicados',refreshing:'Buscando nuevos informes publicados…',
  prepare:'Preparar la lista de revisión de hoy',preparing:'Preparando la lista de revisión…',history:'Historial de ediciones',
  today:'Edición de hoy',open:'Abrir el análisis diario',held:'Revisión de posiciones',discovery:'Análisis fuera de tu cartera',
  allocated:'Posiciones seleccionadas',completed:'Revisiones completadas',researchCount:'Informes disponibles',pending:'Pendiente de revisión',complete:'Revisión guardada',holdingEmpty:'No hay posiciones elegibles en esta edición.',
  allComplete:'No hay posiciones pendientes de revisión.',notSelected:'Esta posición no figura en la lista de revisión de hoy.',
  returnToPending:'Volver a las revisiones pendientes',nextHolding:'Siguiente posición pendiente',holdingOverview:'Ver posición y valoración',
  returnToHoldings:'Volver a la revisión de posiciones',
  syncing:'Verificando el progreso guardado de las revisiones…',syncFailed:'No se pudo verificar el progreso más reciente. Se muestran los últimos recuentos cargados.',
  savedPending:'El análisis se guardó. La revisión de hoy sigue pendiente de un resultado que cumpla los requisitos.',
  viewHoldings:'Ver lista',viewCompleted:'Ver progreso',viewReports:'Ver informes',
  noCompleted:'No hay revisiones de posiciones completadas en esta fecha.',showHoldings:'Ver todas las posiciones seleccionadas',
  all:'Todos',stock:'Acciones individuales',fund:'ETF y ETP',market:'Análisis de mercado',
  filters:'Filtrar informes por tipo',more:'Ver todos los informes disponibles',fewer:'Ver menos informes',
  deepResearch:'Análisis en profundidad',deepTopics:'Análisis en profundidad por tema',
  unfilledByPool:'Publicaciones insuficientes',unfilledByHoldings:'Excluidos por estar en tu cartera',
  awaitingSelection:'Informes publicados pendientes de inclusión',historicalSelection:'Publicados fuera de la edición guardada',
  reasonUnknown:'No se pudo confirmar por qué faltan informes.',
  noReports:'Esta edición no tiene informes verificados de este tipo.',source:'Fuentes',next:'Próxima comprobación',
  evidenceDate:'Fecha de los datos',reviewDate:'Fecha de referencia de la revisión',published:'Publicado',savedAt:'Guardado a las',captured:'Captura de la cartera',
  inLanguage:'Idioma del contenido',taipei:'Taipéi',holdingDetails:'Abrir la revisión de la posición',reportDetails:'Leer los detalles del análisis',filings:'Documentos presentados a la SEC',
  reportMissing:'Este informe no está disponible en la edición guardada.',returnToReports:'Volver a la lista de análisis',
  scheduled:'Programada',awaitingEvidence:'Evidencia pendiente',failed:'Revisión fallida',lastAttempt:'Último intento',
 },
} satisfies Record<string, typeof en>;
type Locale=keyof typeof copy;
type EditionSection=typeof editionSections[number];
type EditionRoute=ReturnType<typeof readMemberEditionRoute>;
type Kind=typeof kinds[number];
type Source={url:string;title?:string;date?:string};
type Review={market:string;symbol:string;status:'pending'|'complete';completedAt?:string;attemptedAt?:string;
 stage?:'scheduled'|'awaiting-evidence'|'failed'|'complete';review?:{
 summary?:string;nextCheck?:string;sources?:Source[];citations?:string[];locale?:string;asOf?:string;
}};
type Report={id:string;kind:Kind;market:string|null;symbol:string|null;asOf:string;publishedAt:string;locale?:string;payload:{
 title:string;summary:string;nextCheck?:string;sources?:Source[];sections?:{title:string;body:string}[];locale?:string;
 comparison?:unknown;comparisonValues?:unknown;
}};
type Edition={
 status:'ready'|'not-created';day:string;capturedAt?:string;holdingsCount:number;reviews:Review[];research:Report[];expected:Record<Kind|'reviews',number>;
 counts:Record<Kind|'reviews'|'completedReviews',number>;
 availability?:Record<Kind,{published:number;excludedHoldings:number}>;
};
type Outcome={state:'received';edition:Edition}|{state:'unavailable'}|{state:'restricted'};
type EditionResult={scope:string;key:string;outcome:Outcome;refreshFailed?:'read'|'prepare'};

function editionResult(previous:EditionResult|null, scope:string, key:string, outcome:Outcome, request:'read'|'prepare'):EditionResult {
 if (outcome.state==='unavailable'&&previous?.scope===scope
  &&previous.outcome.state==='received'&&previous.outcome.edition.status==='ready') {
  return {...previous,key,refreshFailed:request};
 }
 return {scope,key,outcome};
}
const isoDay=/^\d{4}-\d{2}-\d{2}$/;
const languageOf=(value:unknown):Locale|undefined=>typeof value==='string'&&Object.hasOwn(copy,value)?value as Locale:undefined;
const numberKeys=(source:unknown, keys:string[])=>source!==null&&typeof source==='object'&&keys.every(key=>{
 const value=(source as Record<string,unknown>)[key];
 return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
});
function isEdition(body:unknown, day:string):body is Edition {
 if(!body||typeof body!=='object') return false;
 const data=body as Partial<Edition>;
 return data.day===day&&(data.status==='ready'||data.status==='not-created')
  &&Array.isArray(data.reviews)&&Array.isArray(data.research)
  &&numberKeys(data.expected,[...kinds,'reviews'])&&numberKeys(data.counts,[...kinds,'reviews','completedReviews'])
  &&data.reviews.every(row=>row&&typeof row.market==='string'&&typeof row.symbol==='string'&&(row.status==='pending'||row.status==='complete'))
  &&data.research.every(row=>row&&typeof row.id==='string'&&kinds.includes(row.kind)
   &&typeof row.payload?.title==='string'&&typeof row.payload?.summary==='string');
}

async function readEdition(day:string, locale:Locale, signal:AbortSignal, prepare=false):Promise<Outcome> {
 const query=new URLSearchParams({day,locale});
 const response=await fetch(`/api/portfolio-research-edition?${query}`, {
  method:prepare?'POST':'GET',cache:'no-store',credentials:'same-origin',signal,
 });
 if(response.status===401||response.status===403) return {state:'restricted'};
 if(!response.ok) return {state:'unavailable'};
 const body=await response.json();
 return isEdition(body,day)?{state:'received',edition:body}:{state:'unavailable'};
}

function localDateTime(when:unknown, locale:Locale) {
 const time=typeof when==='string'?Date.parse(when):NaN;
 if(!Number.isFinite(time)) return null;
 return new Intl.DateTimeFormat(locale, {timeZone:'Asia/Taipei',dateStyle:'short',timeStyle:'short'}).format(time);
}

function Sources({items, label}:{items:Source[]|undefined;label:string}) {
 if(!Array.isArray(items)) return null;
 const valid=items.flatMap(item=>{
  try {
   if(typeof item?.url!=='string') return [];
   const url=new URL(item.url);
   if(url.protocol!=='https:'||url.username||url.password) return [];
   return [{href:url.href,title:typeof item.title==='string'&&item.title.trim()?item.title:url.hostname,date:item.date}];
  } catch {return [];}
 });
 if(!valid.length) return null;
 return <div className="member-edition-sources"><strong>{label}</strong>
  <ul>{valid.map(({href,title,date},index)=><li key={`${href}-${index}`}>
   <a href={href} target="_blank" rel="noreferrer">{title}</a>{date&&isoDay.test(date)&&<> · <time dateTime={date}>{date}</time></>}
  </li>)}</ul>
 </div>;
}

function LanguageRemark({reading, actual, label}:{reading:Locale;actual?:string;label:string}) {
 const language=languageOf(actual);
 return language&&language!==reading?<small className="member-edition-language">{label} <span lang={language}>{researchLanguageNames[language]}</span></small>:null;
}

function ReviewStatus({row,words}:{row:Review;words:typeof en}) {
 const stage=row.status==='complete'?'complete':['scheduled','awaiting-evidence','failed'].includes(row.stage??'')?row.stage:'pending';
 const label=stage==='complete'?words.complete:stage==='scheduled'?words.scheduled
  :stage==='awaiting-evidence'?words.awaitingEvidence:stage==='failed'?words.failed:words.pending;
 return <span className={`member-edition-tag ${stage??row.status}`}>{label}</span>;
}

function HoldingRows({rows,locale,viewLocale,words,showLinks,empty,section,search,historyDay}:{
 rows:Review[];locale:string;viewLocale:Locale;words:typeof en;showLinks:boolean;empty:string;
 section:EditionSection|null;search:string;historyDay?:string;
}) {
 if(!rows.length) return <p className="portfolio-muted">{empty}</p>;
 return <ul className="member-edition-list">{rows.map(row=>{
  const completed=localDateTime(row.completedAt,viewLocale);
  const attempted=!completed&&localDateTime(row.attemptedAt,viewLocale);
  const review=row.status==='complete'?row.review:undefined;
  const filings=Array.isArray(review?.citations)?review.citations.filter(entry=>typeof entry==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(entry)):[];
  return <li key={`${row.market}:${row.symbol}`} className="member-edition-row">
   <div className="member-edition-row-top">
    <div className="member-edition-ticker"><strong>{row.symbol}</strong><small>{row.market}</small></div>
    <ReviewStatus row={row} words={words}/>
   </div>
   {completed&&<small>{words.savedAt} <time dateTime={row.completedAt}>{completed}</time> · {words.taipei}</small>}
   {attempted&&<small>{words.lastAttempt} <time dateTime={row.attemptedAt}>{attempted}</time> · {words.taipei}</small>}
   {review&&<div className="member-edition-row-body" lang={languageOf(review.locale)}>
    <LanguageRemark reading={viewLocale} actual={review.locale} label={words.inLanguage}/>
    {review.summary&&<p>{review.summary}</p>}
    {review.asOf&&isoDay.test(review.asOf)&&<small>{words.reviewDate} <time dateTime={review.asOf}>{review.asOf}</time></small>}
    {review.nextCheck&&<p><strong>{words.next}</strong> {review.nextCheck}</p>}
    <Sources items={review.sources} label={words.source}/>
    {!!filings.length&&<small>{words.filings} {filings.join(' · ')}</small>}
   </div>}
   {showLinks&&<a className="text-link member-edition-holding-link" href={memberHoldingReviewHref(locale,row,{
    returnSection:section??'pending',returnDay:historyDay,search,
   })}>{words.holdingDetails} <span aria-hidden="true">→</span>
    <span className="sr-only"> {row.market} {row.symbol}</span>
   </a>}
  </li>;
 })}</ul>;
}

function Reports({edition,reading,words,showAll,filter,onFilter,mode,search}:{
 edition:Edition;reading:Locale;words:typeof en;showAll:boolean;filter:Kind|'all';
 onFilter:(filter:Kind|'all')=>void;mode:'daily'|'history';search:string;
}) {
 const [expanded,setExpanded]=useState(showAll);
 const groupId=useId();
 const groups=filter==='all'?kinds:[filter];
 const previewSize=filter==='all'?1:3;
 const restrictList=groups.some(kind=>edition.counts[kind]>previewSize);
 return <>
  <DeepResearchNav reading={reading} words={words}/>
  <div className="member-edition-filters" role="group" aria-label={words.filters}>
   {(['all',...kinds] as const).map(kind=><button key={kind} className="btn" type="button" aria-pressed={kind===filter}
    onClick={()=>{onFilter(kind);setExpanded(showAll);}}>{words[kind]} <small>{kind==='all'?edition.research.length:`${edition.counts[kind]} / ${edition.expected[kind]}`}</small></button>)}
  </div>
  {groups.map(kind=>{
   const reports=edition.research.filter(report=>report.kind===kind);
   const shown=expanded?reports:reports.slice(0,previewSize);
   const count=edition.counts[kind];
   const target=edition.expected[kind];
   const reason=memberReportShortfall(count,target,edition.availability?.[kind]);
   return <section className="member-edition-report-group" key={kind} aria-labelledby={`${groupId}-${kind}`}>
    <header className="member-edition-row-top"><h4 id={`${groupId}-${kind}`}>{words[kind]}</h4><strong>{count} / {target}</strong></header>
    {reason?<ul className="member-edition-shortfall">
     {reason.unfilledByPool>0&&<li>{words.unfilledByPool} · {reason.unfilledByPool}</li>}
     {reason.unfilledByHoldings>0&&<li>{words.unfilledByHoldings} · {reason.unfilledByHoldings}</li>}
     {reason.awaitingSelection>0&&<li>{mode==='history'?words.historicalSelection:words.awaitingSelection} · {reason.awaitingSelection}</li>}
    </ul>:count<target&&<p className="portfolio-muted">{words.reasonUnknown}</p>}
    {shown.length?<ul className="member-edition-list">{shown.map(report=><li className="member-edition-row" key={report.id}>
     <ReportBody report={report} reading={reading} words={words}
      href={memberReportHref(reading,edition.day,report.id,mode,search)}/>
    </li>)}</ul>
     :<p className="portfolio-muted">{words.noReports}</p>}
   </section>;
  })}
  {restrictList&&<button className="btn" type="button" aria-expanded={expanded} onClick={()=>setExpanded(value=>!value)}>
   {expanded?words.fewer:words.more}
  </button>}
 </>;
}

function DeepResearchNav({reading,words}:{reading:Locale;words:typeof en}) {
 const catalog=memberPublicHref(reading,'/reports/');
 const topics=researchEditionCopy[reading].topics;
 return <nav className="member-edition-topics" aria-label={words.deepTopics}>
  <a className="text-link" href={catalog}>{words.deepResearch} <span aria-hidden="true">→</span></a>
  {reportTopics.map(topic=><a key={topic} href={`${catalog}?topic=${topic}`}>{topics[topic as keyof typeof topics]}</a>)}
 </nav>;
}

function ReportBody({report,reading,words,href,focus=false}:{report:Report;reading:Locale;words:typeof en;href?:string;focus?:boolean}) {
 const {market,symbol,asOf,payload}=report;
 const actual=languageOf(payload.locale??report.locale);
 const published=localDateTime(report.publishedAt,reading);
 const sections=Array.isArray(payload.sections)?payload.sections.filter(section=>section&&typeof section.title==='string'&&typeof section.body==='string'):[];
 return <>
  {(market||symbol)&&<small>{[market,symbol].filter(Boolean).join(' ')}</small>}
  {focus?<h3 lang={actual}>{payload.title}</h3>:<h5 lang={actual}><a href={href}>{payload.title}</a></h5>}
  <LanguageRemark reading={reading} actual={actual} label={words.inLanguage}/>
  <p className="member-edition-report-summary" lang={actual}>{payload.summary}</p>
  {isoDay.test(asOf)&&<small>{words.evidenceDate} <time dateTime={asOf}>{asOf}</time></small>}
  {published&&<small>{words.published} <time dateTime={report.publishedAt}>{published}</time> · {words.taipei}</small>}
  {payload.nextCheck&&<p><strong>{words.next}</strong> <span lang={actual}>{payload.nextCheck}</span></p>}
  {focus?<div className="member-edition-report-detail">
   <EditionComparison comparison={payload.comparison} values={payload.comparisonValues} locale={actual??reading}/>
   {sections.map(({title,body},index)=><div key={index} lang={actual}><strong>{title}</strong><p>{body}</p></div>)}
   <Sources items={payload.sources} label={words.source}/>
  </div>:null}
 </>;
}

function EditionHighlights({edition,reading,words,search}:{
 edition:Edition;reading:Locale;words:typeof en;search:string;
}) {
 const featured=kinds.flatMap(kind=>edition.research.find(report=>report.kind===kind)??[]);
 return <div className="member-edition-highlights">
  <section aria-label={words.held}>
   <h4>{words.held}</h4>
   {edition.reviews.length?<ul>{edition.reviews.slice(0,5).map(row=><li key={`${row.market}:${row.symbol}`}>
    <a href={memberHoldingReviewHref(reading,row,{search,returnSection:row.status==='complete'?'completed':'pending'})}>
     <strong>{row.symbol}</strong> <small>{row.market}</small>
    </a>
    <ReviewStatus row={row} words={words}/>
   </li>)}</ul>:<p className="portfolio-muted">{words.holdingEmpty}</p>}
  </section>
  <section aria-label={words.discovery}>
   <h4>{words.discovery}</h4>
   {featured.length?<ul className="member-edition-featured">{featured.map(report=>{
    const actual=languageOf(report.payload.locale??report.locale);
    return <li key={report.id}>
     <div className="member-edition-featured-heading">
      <a href={memberReportHref(reading,edition.day,report.id,'summary',search)} lang={actual}>{report.payload.title}</a>
      {isoDay.test(report.asOf)&&<time dateTime={report.asOf}>{report.asOf}</time>}
     </div>
     <LanguageRemark reading={reading} actual={actual} label={words.inLanguage}/>
     <p lang={actual}>{report.payload.summary}</p>
    </li>;
   })}</ul>:<p className="portfolio-muted">{words.noReports}</p>}
  </section>
 </div>;
}

export function MemberResearchEdition({locale,today,mode='daily',refreshVersion=0,reviewing,reviewSavedToday,renderReview,historyRoute,onHistoryDate,onHistorySection}:{
 locale:string;today:string;mode?:'summary'|'daily'|'history';refreshVersion?:number;
 reviewing?:Pick<Review,'market'|'symbol'>;reviewSavedToday?:boolean;renderReview?:(row:Review)=>ReactNode;
 historyRoute?:EditionRoute&{serial:number};onHistoryDate?:(day:string)=>void;onHistorySection?:(section:EditionSection|null)=>void;
}) {
 const lang=languageOf(locale)??'en';
 const words=copy[lang];
 const heading=useId();
 const dateInput=useId();
 const compact=mode==='summary';
 const search=typeof window==='undefined'?'':window.location.search;
 const [reportFilter,setReportFilter]=useState(()=>memberReportType(search));
 const [localRoute,setRoute]=useState(()=>({
  ...readMemberEditionRoute(typeof window==='undefined'?'':window.location.search,today,mode),serial:0,
 }));
 const route=historyRoute??localRoute;
 const day=route.day||today;
 const reportId=mode==='history'&&route.day&&route.section==='reports'?readMemberReportRoute(search):null;
 const reportFromDashboard=reportId&&day===today&&new URLSearchParams(search).get('reportFrom')==='summary';
 const heldHeading=useRef<HTMLHeadingElement>(null);
 const reportsHeading=useRef<HTMLHeadingElement>(null);
 const reportArticle=useRef<HTMLElement>(null);
 const focusedRoute=useRef<number|null>(null);
 const [attempt,setAttempt]=useState(0);
 const scope=`${day}:${lang}`;
 const key=`${scope}:${attempt}:${refreshVersion}`;
 const [result,setResult]=useState<EditionResult|null>(null);
 const [preparingKey,setPreparingKey]=useState<string|null>(null);
 const preparing=preparingKey===key;
 const action=useRef<AbortController|null>(null);
 const current=result?.scope===scope?result.outcome:null;
 const edition=current?.state==='received'?current.edition:null;
 const ready=edition?.status==='ready';
 const syncing=ready&&result?.key!==key;
 const refreshFailed=ready&&!syncing&&result?.refreshFailed;
 const availableReports=edition?kinds.reduce((sum,kind)=>sum+edition.counts[kind],0):0;
 const targetReports=edition?kinds.reduce((sum,kind)=>sum+edition.expected[kind],0):0;
 const canRefresh=mode==='daily'&&day===today&&ready&&!syncing;
 const captured=localDateTime(edition?.capturedAt,lang);
 const Title=compact?'h3':'h2';
 const completedOnly=route.section==='completed';
 const pendingOnly=route.section==='pending';
 const pendingCount=edition?Math.max(edition.counts.reviews-edition.counts.completedReviews,0):0;
 const reviewSelection=reviewing&&edition?.reviews.find(row=>row.market===reviewing.market&&row.symbol===reviewing.symbol);
 const reportSelection=reportId&&edition?.research.find(report=>report.id===reportId);
 const nextReview=reviewing&&edition&&nextPendingHolding(edition.reviews,reviewing);
 const backToSection=new URLSearchParams(search).get('reviewSection');

 useEffect(()=>{
  const restore=()=>{
   const restored=window.location.search;
   setReportFilter(memberReportType(restored));
   if(mode!=='history')setRoute(previous=>({...readMemberEditionRoute(restored,today,mode),serial:previous.serial+1}));
  };
  window.addEventListener('popstate',restore);
  return ()=>window.removeEventListener('popstate',restore);
 },[today,mode]);

 useEffect(()=>{
  if(!ready||compact||!route.section||reportId||focusedRoute.current===route.serial)return;
  const target=route.section==='reports'?reportsHeading.current:heldHeading.current;
  if(!target)return;
  focusedRoute.current=route.serial;
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
 },[ready,compact,reportId,route]);

 useEffect(()=>{
  if(!reportId||!ready)return;
  reportArticle.current?.focus();
 },[reportId,ready]);

 function selectReportFilter(filter:Kind|'all') {
  const url=new URL(window.location.href);
  if(filter==='all')url.searchParams.delete('reportType');
  else url.searchParams.set('reportType',filter);
  if(url.href!==window.location.href)window.history.replaceState(window.history.state,'',url);
  setReportFilter(filter);
 }

 function navigate(next:EditionRoute) {
  if(mode==='history'){
   onHistorySection?.(next.section);
   return;
  }
  const url=new URL(window.location.href);
  if(next.section)url.searchParams.set('editionSection',next.section);
  else url.searchParams.delete('editionSection');
  if(next.day)url.searchParams.set('editionDay',next.day);
  else url.searchParams.delete('editionDay');
  if(url.href!==window.location.href)window.history.pushState(window.history.state,'',url);
  setRoute(previous=>({...next,serial:previous.serial+1}));
 }

 function followSection(event:MouseEvent<HTMLAnchorElement>,section:EditionSection) {
  if(compact||reviewing||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  navigate({section,day:mode==='history'?day:''});
 }

 useEffect(()=>{
  const controller=new AbortController();
  const finish=(outcome:Outcome)=>{
   if(controller.signal.aborted)return;
   setResult(previous=>editionResult(previous,scope,key,outcome,'read'));
  };
  void readEdition(day,lang,controller.signal)
   .then(async outcome=>{
    if(controller.signal.aborted) return;
    if(mode!=='history'&&day===today&&outcome.state==='received'&&outcome.edition.status==='not-created'){
     setPreparingKey(key);
     outcome=await readEdition(day,lang,controller.signal,true);
    }
    finish(outcome);
   })
   .finally(()=>{if(!controller.signal.aborted)setPreparingKey(current=>current===key?null:current);})
   .catch(()=>finish({state:'unavailable'}));
  return ()=>{controller.abort();action.current?.abort();action.current=null;};
 },[key,scope,day,lang,mode,today]);

 async function prepare() {
  if(mode==='history'||day!==today||preparing||action.current||(!canRefresh&&edition?.status!=='not-created')) return;
  const controller=new AbortController();
  action.current=controller;
  setPreparingKey(key);
  const finish=(outcome:Outcome)=>{
   if(!controller.signal.aborted)setResult(previous=>editionResult(previous,scope,key,outcome,'prepare'));
  };
  try {
   finish(await readEdition(day,lang,controller.signal,true));
  } catch {
   finish({state:'unavailable'});
  } finally {
   if(action.current===controller){action.current=null;setPreparingKey(null);}
  }
 }

 return <section className={`panel panel-body member-edition${compact?' member-edition-summary':''}`} lang={lang} aria-labelledby={heading}>
  <header className="member-edition-header">
   <div>
   <Title id={heading}>{reportId?words.reportDetails:mode==='history'?words.history:words.title}</Title>
    <small>{words.day} <time dateTime={day}>{day}</time>{ready&&<> · {words.saved}</>}</small>
    {captured&&!compact&&<small className="member-edition-captured">{words.captured} <time dateTime={edition?.capturedAt}>{captured}</time> · {words.taipei}</small>}
   </div>
   <div className="member-edition-actions">
    {compact?<a className="text-link" href={workspaceHref(locale,'daily-action')}>{words.open} <span aria-hidden="true">→</span></a>
    :reportId?<a className="text-link" href={memberReportReturnHref(locale,day,today,search)}>
     {reportFromDashboard?memberDashboardCopy(lang).title:words.returnToReports}</a>
    :mode==='history'?<>
     <label htmlFor={dateInput}>{words.day}</label>
     <input id={dateInput} type="date" min="2000-01-01" max={today} value={day} disabled={preparing}
      onChange={event=>{const value=event.target.value;if(!value||validPortfolioDate(value,today))onHistoryDate?.(value);}}/>
     {day!==today&&<button className="btn" type="button" onClick={()=>onHistoryDate?.(today)}>{words.today}</button>}
    </>:reviewing?<a className="text-link" href={memberReviewReturnHref(locale,search)}>
     {backToSection==='holdings'||backToSection==='completed'?words.returnToHoldings:words.returnToPending}</a>
     :<a className="text-link" href={workspaceHref(locale,'portfolio-history')}>{words.history} <span aria-hidden="true">→</span></a>}
   </div>
  </header>

  {!current||preparing&&!ready?<p className="portfolio-muted" role="status">{preparing?words.preparing:words.loading}</p>
  :current.state==='unavailable'?<p className="portfolio-muted" role="status">{words.unavailable}{!compact&&<>
   {' '}<button className="text-link" type="button" onClick={()=>setAttempt(value=>value+1)}>{words.retry}</button></>}</p>
  :current.state==='restricted'?<p className="portfolio-muted" role="status">{words.restricted}</p>
  :current.edition.status==='not-created'?<div className="member-edition-empty">
   <p className="portfolio-muted" role="status">{words.missing}</p>
   {!compact&&mode!=='history'&&day===today&&<button className="btn primary" type="button" onClick={()=>void prepare()}>{words.prepare}</button>}
  </div>
  :<div>
   {preparing?<p className="portfolio-muted" role="status">{words.refreshing}</p>
    :syncing&&<p className="portfolio-muted" role="status">{words.syncing}</p>}
   {!preparing&&refreshFailed&&<p className="portfolio-muted" role="status">{words.syncFailed}{' '}
    <button className="text-link" type="button" onClick={()=>{if(refreshFailed==='prepare')void prepare();else setAttempt(value=>value+1);}}>{words.retry}</button>
   </p>}
   {reportId?(reportSelection?<article className="member-edition-open-report" ref={reportArticle} tabIndex={-1}>
    <ReportBody report={reportSelection} reading={lang} words={words} focus/>
   </article>:<p className="portfolio-muted" role="status">{words.reportMissing}</p>):<>
   <ul className="member-edition-counts">
    {([
     ['holdings',words.allocated,current.edition.counts.reviews,current.edition.expected.reviews,words.viewHoldings],
     ['completed',words.completed,current.edition.counts.completedReviews,current.edition.counts.reviews,words.viewCompleted],
     ['reports',words.researchCount,availableReports,targetReports,words.viewReports],
    ] as const).map(([section,label,value,target,hint])=><li key={section}>
     <a className="member-edition-count-link" href={memberEditionHref(locale,section,mode==='history'?day:undefined,search)}
       aria-current={route.section===section?'location':undefined} onClick={event=>followSection(event,section)}>
      <span className="member-edition-count-label">{label}</span>
      <strong aria-live={section==='completed'?'polite':undefined}>{value} / {target}</strong>
      <span className="member-edition-count-hint">{hint} <span aria-hidden="true">→</span></span>
     </a>
    </li>)}
   </ul>
   {compact&&<EditionHighlights edition={current.edition} reading={lang} words={words} search={search}/>}
   {reviewing?<div className="member-edition-review-focus">
    {reviewSelection?<>
     <div className="member-edition-row-top">
      <div className="member-edition-ticker">
       <h3>{reviewSelection.symbol} · {reviewSelection.market}</h3>
       <ReviewStatus row={reviewSelection} words={words}/>
      </div>
      <div className="member-edition-actions">
       <a className="text-link" href={actionHref(locale,reviewSelection)}>{words.holdingOverview}</a>
       {nextReview&&<a className="btn" href={memberHoldingReviewHref(locale,nextReview,{search})}>{words.nextHolding} · {nextReview.symbol} <span aria-hidden="true">→</span></a>}
      </div>
     </div>
     {reviewSavedToday&&reviewSelection.status==='pending'&&!syncing&&!refreshFailed
      &&<p className="portfolio-muted" role="status">{words.savedPending}</p>}
     <div lang={bilingualWorkspaceLocale(locale)}>{renderReview?.(reviewSelection)}</div>
    </>:<p className="portfolio-muted" role="status">{words.notSelected}</p>}
   </div>:!compact&&<div className="member-edition-columns">
    <section aria-labelledby={`${heading}-held`}>
     <div className="member-edition-row-top">
      <h3 id={`${heading}-held`} ref={heldHeading} tabIndex={-1}>{completedOnly?words.completed:pendingOnly?words.pending:words.held}</h3>
      {completedOnly||pendingOnly?<a className="text-link" href={memberEditionHref(locale,'holdings',mode==='history'?day:undefined,search)}
       onClick={event=>followSection(event,'holdings')}>{words.showHoldings}</a>
       :mode==='daily'&&<a className="text-link" href={memberEditionHref(locale,'pending',undefined,search)}
        onClick={event=>followSection(event,'pending')}>{words.pending} · {pendingCount} <span aria-hidden="true">→</span></a>}
     </div>
     <HoldingRows rows={current.edition.reviews.filter(row=>completedOnly?row.status==='complete':!pendingOnly||row.status==='pending')}
      locale={locale} viewLocale={lang} words={words} showLinks={day===today} section={route.section} search={search}
      historyDay={mode==='history'?day:undefined}
      empty={completedOnly?words.noCompleted:pendingOnly?words.allComplete:words.holdingEmpty}/>
    </section>
    <section aria-labelledby={`${heading}-reports`}>
     <div className="member-edition-row-top"><h3 id={`${heading}-reports`} ref={reportsHeading} tabIndex={-1}>{words.discovery}</h3>
      {canRefresh&&<button className="text-link" type="button" disabled={preparing} onClick={()=>void prepare()}>{words.refresh}</button>}
     </div>
     <Reports key={`${day}:${route.section==='reports'?route.serial:-1}`} edition={current.edition} reading={lang} words={words}
      showAll={route.section==='reports'} filter={reportFilter} onFilter={selectReportFilter} mode={mode==='history'?'history':'daily'} search={search}/>
    </section>
   </div>}</>}
  </div>}
  {!compact&&!reviewing&&!ready&&<DeepResearchNav reading={lang} words={words}/>}
 </section>;
}
