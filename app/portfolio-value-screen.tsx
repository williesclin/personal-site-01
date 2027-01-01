'use client';
import {useEffect,useState,useMemo} from 'react';
import {screenKind,screenRows,trialDiscount,discountCeiling,screenLabels,screenTitle} from './value-screen.mjs';
import type {DailyValuation,DailyValuations} from './portfolio-valuation';
import './value-screen.css';
import {sharedScreen} from './shared-screen.mjs';

export type ScreenFeed={day:string;archived:boolean;sessions:{US?:string;TW?:string};rows:Record<string,unknown>[]};

type Props={feed?:ScreenFeed|null;locale:string; day:string; usSession?:string|null; batch?:DailyValuations|null;
 values:ReadonlyMap<string,DailyValuation>; catalogue:{market:string;symbol:string;name:string}[];
 ranges:ReadonlyMap<string,unknown>; held:ReadonlySet<string>; watch:ReadonlySet<string>; initial:string; onTitle?:(value:string)=>void; fallback:boolean};
const money=(x:number)=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=(n:number)=>n.toFixed(2)+'%';
const words=(locale:string)=>(en:string,zh:string,ja:string,ko:string,es:string)=>({en,'zh-hant':zh,ja,ko,es}[locale]??en);
type Copy=ReturnType<typeof words>;
function gap(t:Copy,n:number) {
 return (n<0?t('Premium','溢價','割高','할증','Prima'):t('Discount','折價','割引','할인','Descuento'))+' '+pct(Math.abs(n));
}

function Estimate({symbol,t,model,currency}:{symbol:string;t:Copy;model:{base:number;bear:number};currency:string}){
 const [input,setInput]=useState('');
 const quote=/^\d+(?:\.\d{1,6})?$/.test(input)?trialDiscount(Number(input),model):null;
 return <div className="value-trial">
  <label>{t('Try a price','輸入價格試算','価格を試算','가격 입력','Probar precio')} · {symbol} ({currency})
   <input autoComplete="off" type="text" inputMode="decimal" value={input} maxLength={16}
    onChange={e=>setInput(e.target.value.trim())}/>
  </label>
  <output aria-live="polite">{quote?gap(t,quote.discount)+' · '+t('Bear case','保守情境','弱気','보수적','Pesimista')+' '+gap(t,quote.downsideCase)
    :input?t('Enter a positive price','請輸入大於零的價格','正の価格を入力','양수 입력','Introduce un precio positivo'):null}</output>
  <small>{t('Local estimate only. Never saved or ranked.','僅在本頁試算，不儲存、不列入排名。','この画面のみ。保存・順位付けなし。','저장 및 순위 반영 없음.','Cálculo local, sin guardar ni clasificar.')}</small>
 </div>;
}

export function PortfolioValueScreen({locale,day,usSession,batch,feed,values:original,catalogue,held,watch,ranges,initial,fallback,onTitle}:Props) {
 const t=words(locale);
 const [market,setMarket]=useState(()=>{
  const m=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('screenMarket');
  return m==='US'||m==='TW'?String(m):'';
 }),[scope,setScope]=useState('all'),[query,setQuery]=useState('');
 const [kind,setKind]=useState(initial),[threshold,setThreshold]=useState(30),[limit,setLimit]=useState(10);
 const [drop,setDrop]=useState(10),[expanded,setExpanded]=useState(false);
 const mode=screenKind(query)||kind;
 const pullback=mode==='pullback',cut=pullback?drop:threshold;
 const multiples=mode==='multiples',prices=mode==='closes'||multiples,ai=mode==='ai';
 const {shared,resolved:values,conflicts}=useMemo(()=>sharedScreen(feed,day,batch,original,usSession),[feed,day,batch,original,usSession]);
 const quotes=[...shared.values()],twCount=quotes.filter(q=>q.market==='TW').length,usCount=quotes.length-twCount;
 const aiReady=quotes.some(q=>q.review&&!q.lookupOnly);
 const {total,comparable,pending,waiting,results,excludedFunds,priceOnly}=screenRows({day,usSession,batch,values,catalogue,held,watch,shared,
  ranges,market:pullback?'US':multiples?'TW':market,scope,query,kind:mode,threshold:cut});
 const options=[
  ['discount',t('Undervalued','低估股','割安株','저평가주','Infravaloradas')],
  ['bear',t('Bear case discount','保守情境仍低估','弱気でも割安','보수적 저평가','Descuento pesimista')],
  ['premium',t('Overvalued','高估股','割高株','고평가주','Sobrevaloradas')],
  ['pullback',t('US 5-session pullback','美股五日回落','米国株の5日下落','미국 5일 하락','Caída de 5 sesiones EE. UU.')],
  ['all',t('All comparable','全部可比較','比較可能','비교 가능','Comparables')],
  ['waiting',t('Awaiting price','有估值待補價','終値待ち','종가 대기','Falta el cierre')],
  ['pending',t('All incomplete','全部資料未齊','データ不足','데이터 부족','Datos incompletos')],
  ['closes',t('Shared closes','共用收盤價','共通終値','공용 종가','Cierres compartidos')],
  ['ai',t('AI review','AI 複核','AI 検証','AI 검토','Revisión IA')],
  ['multiples',t('TWSE low multiples','上市低倍數','台湾低倍率','대만 저배수','Múltiplos bajos TWSE')]
 ];
 const label=options.find(([key])=>key===mode)?.[1]??'';
 const heading=['discount','premium','pullback'].includes(mode)?screenTitle(locale,mode):label;
 useEffect(()=>{onTitle?.(heading);},[heading,onTitle]);
 const change=(v:string)=>{setKind(v);if(v==='multiples')setMarket('TW');if(screenKind(query))setQuery('');setLimit(10);};
 const reset=()=>{setExpanded(false);setScope('all');setMarket('');setQuery('');setKind('discount');setThreshold(30);setDrop(10);setLimit(10);};
 const showEstimates=mode==='discount'&&!results.length&&waiting.length>0;
 const lookup=!prices&&!results.length&&!showEstimates&&!pullback&&!ai&&query.trim()&&!screenKind(query)&&priceOnly.length;
 const rows=showEstimates?waiting:lookup?priceOnly:results;
 const choose=(k:string,m:string,minimum=30)=>{
  setMarket(m);setScope('all');setQuery('');setThreshold(minimum);setExpanded(false);change(k);
 };
 const noPrice=t('No verified shared close yet.','尚無核對完成的共用收盤價。','確認済みの終値はまだありません。','확인된 공용 종가가 없습니다.','Aún no hay cierres verificados.');
 const aiPending=t('AI ranking awaits independent validation. The discount screen uses valuation rules.','AI 排名待樣本外驗證。目前低估股依估值折價排序。','AI 順位は検証待ちです。現在は割引率順です。','AI 순위 검증 전입니다. 현재 할인율 순으로 표시합니다.','IA pendiente de validación. El filtro actual ordena por descuento.');
 const base=t('Base value','基準估值','基準値','기준 가치','Valor base');
 const bear=t('Bear value','保守估值','弱気評価','보수적 가치','Valor pesimista');
 const close=t('Close','收盤','終値','종가','Cierre');
 const hold=t('Held','已持有','保有中','보유','En cartera');
 const waitingLabel=options[5][1];
 const allLabel=options[4][1];
 const hasFilters=scope!=='all'||(!!market&&!multiples)||!!query.trim();
 const loading=feed===undefined&&(prices||ai||(!pullback&&!comparable&&mode==='discount'));
 const multiplesCount=quotes.filter(q=>q.venue==='TWSE'&&q.pe>0&&q.pe<=12&&q.pb>0&&q.pb<=1.5).length;
 const emptyMessage=excludedFunds>0
  ?t(`Only ETFs match this view (${excludedFunds}). The screener compares individual stocks.`,`這個範圍只有 ${excludedFunds} 檔 ETF。「找低估股」只比較個股，ETF 不列入排名。`,`この範囲はETFのみ（${excludedFunds}件）です。個別株だけを比較します。`,`이 범위에는 ETF ${excludedFunds}개만 있습니다. 개별 주식만 비교합니다.`,`Solo hay ETF en esta selección (${excludedFunds}). El filtro compara acciones individuales.`)
  :scope==='held'&&!held.size?t('No holdings yet. You can still search all stocks.','目前沒有持倉，仍可直接查詢全部涵蓋股票。','保有株がなくても全銘柄を検索できます。','보유 종목 없이도 전체 종목을 검색할 수 있습니다.','Puedes buscar acciones sin tener cartera.')
  :scope==='watch'&&!watch.size?t('Your watchlist is empty.','目前的個人觀察清單是空的。','ウォッチリストは空です。','관심 목록이 비어 있습니다.','Tu lista de seguimiento está vacía.')
  :t('No stocks in this search.','此搜尋範圍沒有股票。','該当銘柄なし。','해당 종목 없음.','Sin acciones para esta búsqueda.');
 const missing=t('Insufficient data','資料不足','データ不足','자료 부족','Datos insuficientes');
 return <section className="value-screen" aria-label={label}>
  <div className="value-panel">
   <p className="value-lead"><strong>{screenLabels(locale)[1]}</strong> · {multiples?
    t('P/E up to 12× and P/B up to 1.5×, both positive.','本益比 ≤ 12 倍、股價淨值比 ≤ 1.5 倍，兩者皆須為正。','PER 12倍以下、PBR 1.5倍以下、両方とも正。','PER 12배 이하, PBR 1.5배 이하, 모두 양수.','PER ≤ 12 y P/VC ≤ 1,5, ambos positivos.'):
    prices?t('Search by ticker or company to check the closing price and date.','輸入代號或公司名，查看最近核對的收盤價和交易日。','銘柄名かコードで終値と取引日を確認。','종목명이나 코드로 종가와 거래일을 검색하세요.','Busca el cierre y la fecha por empresa o símbolo.'):
    ai&&!aiReady?aiPending:pullback?
    t('Decline from the 5-session high. A decline alone cannot establish value.','比較收盤價與五日高點。跌幅本身無法判斷低估。','5日高値からの下落率。割安とは限りません。','5일 고점 대비 하락률로 저평가를 판단할 수 없습니다.','Caída desde el máximo de 5 sesiones. No mide valoración.'):
    t('Discount = 1 − close ÷ model value. This is not a forecast return.','折價率＝1 − 收盤價 ÷ 估值。折價不代表預期報酬。','割引率＝1 − 終値 ÷ 評価額。予想収益率とは異なります。','할인율＝1 − 종가 ÷ 평가액. 예상 수익률과 다릅니다.','Descuento = 1 − cierre ÷ valoración. No implica una rentabilidad esperada.')}</p>
   <div className="value-shortcuts" role="group" aria-label={t('Quick screens','快速篩選','クイック検索','빠른 검색','Filtros rápidos')}>
    {([
     ['discount','',30,t('All ≥30%','全部 ≥30%','全体 ≥30%','전체 ≥30%','Todas ≥30%')],
     ['discount','US',30,t('U.S.','美股','米国株','미국','EE. UU.')],
     ['discount','TW',30,t('Taiwan','台股','台湾株','대만','Taiwán')],
     ['bear','',30,t('Bear ≥30%','保守仍 ≥30%','弱気 ≥30%','보수적 ≥30%','Pesimista ≥30%')],
     ['discount','',15,t('All ≥15%','全部 ≥15%','全体 ≥15%','전체 ≥15%','Todas ≥15%')]
    ] as const).map(([k,m,n,title])=><button key={k+m+n} type="button"
     aria-pressed={mode===k&&market===m&&scope==='all'&&cut===n&&!query} onClick={()=>choose(k,m,n)}>{title}</button>)}
    <button type="button" aria-pressed={multiples} onClick={()=>choose('multiples','TW')}>{options[9][1]}</button>
   </div>
   <div className={expanded?"value-fields is-open":"value-fields"} onChange={()=>setLimit(10)}>
    <label>{t('Ticker or company','代號或公司名','銘柄コード・会社名','종목 또는 회사명','Símbolo o empresa')}
     <input value={query} type="search" placeholder={locale==='zh-hant'?'輝達、2330':'NVDA, 2330'} maxLength={64} onChange={e=>setQuery(e.target.value)}/></label>
    <button type="button" className="value-toggle" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)}>
     <span>{t('Filters','篩選條件','絞り込み','필터','Filtros')} · {label}{!['pending','all','closes','multiples'].includes(mode)&&' ≥ '+cut+'%'}
      {market&&!pullback?' · '+market:''}{scope!=='all'?' · '+(scope==='outside'?t('Unheld','持倉外','保有外','미보유','Sin cartera'):scope==='held'?hold:t('Watchlist','觀察','ウォッチ','관심','Seguimiento')):''}</span>
     <span aria-hidden="true">{expanded?'−':'＋'}</span>
    </button>
    <label>{t('Screen','篩選方式','条件','필터','Filtro')}<select value={mode} onChange={e=>change(e.target.value)}>
     {options.map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
    <label>{t('Minimum gap','差距至少','差の下限','최소 차이','Diferencia mínima')}<select value={prices?'':cut} disabled={['pending','all','closes','multiples'].includes(mode)} onChange={e=>(pullback?setDrop:setThreshold)(Number(e.target.value))}>
     {prices&&<option value="">—</option>}{(pullback?[5,10,15,20]:[10,15,20,30,40,50]).map(n=><option key={n} value={n}>{n}%</option>)}</select></label>
    <label>{t('Market','市場','市場','시장','Mercado')}<select disabled={pullback||multiples} value={pullback?'US':multiples?'TW':market} onChange={e=>setMarket(e.target.value)}>
     <option value="">{t('All','全部','すべて','전체','Todos')}</option><option value="US">{t('U.S.','美股','米国','미국','EE. UU.')}</option><option value="TW">{t('Taiwan','台股','台湾','대만','Taiwán')}</option></select></label>
    <label>{t('Coverage','範圍','範囲','범위','Cobertura')}<select value={scope} onChange={e=>setScope(e.target.value)}>
     <option value="all">{t('All covered stocks','全部涵蓋股票','対象全銘柄','전체 종목','Todas las acciones')}</option>
     <option value="outside">{t('Exclude holdings','排除持有公司','保有企業以外','보유 기업 제외','Excluir mi cartera')}</option>
     <option value="held">{t('Held only','只看持倉','保有株のみ','보유만','Solo en cartera')}</option>
     <option value="watch">{t('Watchlist only','只看觀察','ウォッチのみ','관심만','Solo seguimiento')}</option></select></label>
    <button type="button" className="btn" onClick={reset}>{t('Reset','重設條件','リセット','초기화','Restablecer')}</button>
   </div>
   <div className="value-count" role="status">
    {loading?<strong>{t('Checking shared closes…','正在核對共用收盤價…','終値を確認中…','종가 확인 중…','Verificando los cierres…')}</strong>:<>
    <strong>{label} {results.length}</strong>
    {!prices&&<><span>{t('Comparable','可比較','比較可能','비교 가능','Comparables')} {comparable} / {total}</span>
    {!pullback&&<span>{waitingLabel} {waiting.length}</span>}
    <span>{missing} {pending-waiting.length}</span></>}
    {multiples&&<span>{t('With both ratios','兩項比率齊全','両指標あり','두 지표 보유','Con ambos múltiplos')} {total}</span>}
    {prices&&!multiples&&<span>{t('Paired with a valuation','其中有可比較估值','評価付き','가치 평가 있음','Con valoración')} {comparable}</span>}
    {total>0&&excludedFunds>0&&(scope==='watch'||scope==='held')&&<span>{t('ETFs excluded','另排除 ETF','対象外のETF','제외된 ETF','ETF excluidos')} {excludedFunds}</span>}
    </>}
   </div>
   <small className="value-dates"><span>{t('Model date','估值日','評価日','평가일','Fecha de valoración')} {day}</span>
    {!multiples&&(pullback||market!=='TW')&&<span>US {usSession??batch?.marketSessions?.US??'—'}</span>}
    {!pullback&&market!=='US'&&<span>TW {batch?.marketSessions?.TW??'—'}</span>}</small>
   <div className="value-coverage">
    <button type="button" onClick={()=>choose('closes','')} aria-pressed={mode==='closes'}>
     {options[7][1]} · TW {feed===undefined?'…':feed?twCount:'—'} / US {feed===undefined?'…':feed?usCount:'—'} →</button>
    <button type="button" onClick={()=>choose('ai','')} aria-pressed={ai}>
     {aiReady?options[8][1]:t('AI · pending','AI · 待驗證','AI · 検証待ち','AI · 검증 대기','IA · pendiente')} →</button>
   </div>
   {feed===null&&<small role="status">{t('Shared quotes unavailable. Saved estimates are still shown.','共用行情暫時無法讀取，仍可查看已存估值。','共通終値を取得できません。','공용 종가를 불러올 수 없습니다.','Cierres no disponibles. Se mantienen las valoraciones.')}</small>}
   {!!conflicts.size&&<small>{t('Conflicting prices excluded','已排除報價衝突','価格不一致を除外','가격 충돌 제외','Precios en conflicto excluidos')} · {conflicts.size}</small>}
   {multiples&&<p>{t('TWSE · 0 < P/E ≤ 12 and 0 < P/B ≤ 1.5, in ticker order. Check profits and debt before drawing conclusions.','按股票代號排列。低倍數只是研究線索，仍要核對獲利與負債。','台湾上場株の正の PER ≤ 12、PBR ≤ 1.5。割安の確証ではありません。','대만 상장주 양수 PER ≤ 12, PBR ≤ 1.5. 저평가 확정은 아닙니다.','TWSE · PER y P/VC positivos hasta 12 y 1,5. No confirma infravaloración.')}</p>}
   {prices&&feed&&!quotes.some(q=>q.venue==='TPEx')&&!multiples&&market!=='US'&&<small>{t('TPEx close not verified.','上櫃行情尚未核對完成，未列入本次查詢。','店頭市場の終値は未確認です。','장외시장 종가 미확인.','TPEx pendiente de verificación.')}</small>}
   {prices&&!multiples&&<p>{t('Same-session prices. A close alone cannot establish undervaluation.','可搜尋代號或公司。只有收盤價、缺少估值的股票不列入低估排名。','終値のみの銘柄は割安順位に含めません。','종가만 있는 종목은 순위에서 제외됩니다.','Un cierre sin valoración no entra en la clasificación.')}</p>}
   {prices&&!multiples&&market!=='TW'&&feed&&!usCount&&<small>{t('U.S. shared prices await a verified feed.','美股共用行情待確認授權及資料，個人報價不會共用。','米国のデータは確認待ちです。','미국 공용 가격은 확인 대기 중입니다.','Cierres de EE. UU. pendientes de verificación.')}</small>}
   {prices&&quotes.some(q=>q.lookupOnly)&&<small>{t('Live lookup only rows are excluded from ranking.','標示「僅供查價」的即時查詢結果未入庫，不用於排名。','照会のみの価格は順位から除外します。','조회 전용 데이터는 순위에서 제외됩니다.','Los datos solo de consulta no se clasifican.')}</small>}
   {ai&&aiReady&&<p>{t('Reviewed candidates by market, 60-session horizon.','依市場分列已複核候選，觀察期 60 個交易日。','市場別・60営業日','시장별 60거래일','Por mercado, horizonte de 60 sesiones.')}</p>}
   {fallback&&<p role="status">{t('Using the backup stock list. Coverage may be limited.','目前使用備用清單，涵蓋範圍可能較小。','予備リストを使用中。','예비 목록 사용 중.','Se usa la lista de respaldo.')}</p>}
  </div>
  {!loading&&!results.length&&<div className="value-notice">
   <strong>{ai&&!aiReady?options[8][1]+' · '+t('Pending','待驗證','検証中','검증 대기','Pendiente'):
    multiples&&!total&&!query&&scope==='all'?(feed===undefined?t('Loading…','載入中…','読込中…','로딩 중…','Cargando…'):t('Both ratios must match the session.','目前沒有同日且兩項比率齊全的資料。','同日の指標なし。','같은 날짜의 자료 없음.','Faltan múltiplos de la misma fecha.')):
    multiples&&total?t('No matches.','沒有符合兩項條件的股票。','該当なし。','해당 없음.','Sin resultados.'):
    prices&&!total&&!hasFilters?(feed===undefined?t('Loading…','載入中…','読込中…','로딩 중…','Cargando…'):noPrice):
    !total?emptyMessage:
    pullback&&!comparable?t('No verified U.S. ranges.','沒有已核對的美股五日區間。','米国株の範囲データなし。','미국 가격 범위 없음.','Sin rangos verificados.'):
    !comparable?t('There is no verified price and valuation pair yet.','本期尚未配對到完整估值與同日收盤價，暫時無法判斷低估。','評価額と終値の組み合わせがありません。','일치하는 종가와 평가액 없음.','No hay valoración y cierre comparables.'):
    t('No stock meets these conditions.','目前沒有股票符合條件。','該当銘柄なし。','조건에 맞는 종목 없음.','Ninguna acción cumple las condiciones.')}</strong>
   {!total&&hasFilters&&<button type="button" className="btn" onClick={()=>{setScope('all');setMarket('');setQuery('');setLimit(10);setExpanded(false);setKind(mode);}}>
    {t('Show all covered stocks','查看全部涵蓋股票','対象全銘柄を表示','전체 종목 보기','Ver todas las acciones')}</button>}
   {(ai||prices)&&<button type="button" className="btn" onClick={reset}>{screenTitle(locale,'discount')} →</button>}
   {!ai&&!pullback&&!prices&&!!total&&!comparable&&!waiting.length&&!lookup&&<button type="button" className="btn" onClick={()=>change('closes')}>{options[7][1]} →</button>}
   {mode==='discount'&&!comparable&&market!=='US'&&scope==='all'&&!query&&<button type="button" className="btn" onClick={()=>choose('multiples','TW')}>{options[9][1]}{multiplesCount>0?' ('+multiplesCount+')':''} →</button>}
   {showEstimates&&<p>{t('Below are model values awaiting prices. The threshold is a calculation, not a quote.','下方列出待補價的股票。門檻價是依估值推算的價格，尚未確認低估。','以下は終値待ちの試算で、実際の株価とは異なります。','아래는 종가 대기 중인 계산값입니다.','Los siguientes umbrales son cálculos pendientes de cierre.')}</p>}
   {!!comparable&&!pullback&&!ai&&<button type="button" className="btn" onClick={()=>change('all')}>{allLabel} ({comparable})</button>}
   {!!total&&!comparable&&!waiting.length&&!pullback&&!prices&&!ai&&<button type="button" className="btn" onClick={()=>change('pending')}>{options[6][1]}</button>}
  </div>}
  {!prices&&!!results.length&&!!waiting.length&&!['pending','waiting'].includes(mode)&&<button type="button" className="text-link" onClick={()=>change('waiting')}>{waitingLabel} ({waiting.length}) →</button>}
  <div className="value-list">
   {rows.slice(0,limit).map(({id,symbol,name,owned,related,market:venue,comparison:c,model,close:q,review})=>{
    const v=values.get(id),currency=venue==='TW'?'TWD':'USD',lang=locale==='zh-hant'?'zh':'en';
    const ceiling=!c&&model?discountCeiling(model.base,threshold):null;
    const split=v?.missingDetails?.find(x=>x.key==='split-basis');
    const negativeCash=model&&v?.inputs?.some(input=>input.key==='cashFlow'&&input.value<0);
    const headline=prices&&!c&&q?money(q.close)+' '+currency:c?pullback?t('Pullback','回落','下落率','하락률','Caída')+' '+pct(c.discount):gap(t,mode==='bear'?c.downsideCase:c.discount):model?waitingLabel:missing;
    return <article className="value-card" key={id}>
     <header><div><b>{symbol}</b> <small>{venue} · {currency}{owned?' · '+hold:related?' · '+t('Same issuer held','持有同公司其他股別','同社保有','같은 기업 보유','Mismo emisor en cartera'):''}</small>
       {name!==symbol&&<div>{name}</div>}</div><strong className={c?'value-badge':'value-muted'}>{headline}</strong></header>
     {prices&&q?.pe&&q?.pb&&<dl><div><dt>{t('P/E','本益比','PER','PER','PER')}</dt><dd>{money(q.pe)}×</dd></div><div><dt>{t('P/B','股價淨值比','PBR','PBR','P/VC')}</dt><dd>{money(q.pb)}×</dd></div></dl>}
     {(c||model||q&&!prices)&&<dl>
      {!c&&q&&!prices&&<div><dt>{close} · {q.session}</dt><dd>{money(q.close)}</dd></div>}
      {c&&<div><dt>{close} · {c.session}</dt><dd>{money(c.price)}</dd></div>}
      {model&&<><div><dt>{base}</dt><dd>{money(model.base)}</dd></div><div><dt>{bear}</dt><dd>{money(model.bear)}</dd></div></>}
      {ceiling!==null&&<div><dt>{t('Maximum price','折價門檻價','上限価格','최대 가격','Precio máximo')} {threshold}%</dt><dd>≤ {money(ceiling)}</dd></div>}
      {pullback&&c&&<div><dt>{t('Five-session high','五日高點','5日高値','5일 고점','Máximo de 5 sesiones')}</dt><dd>{money(c.high)}</dd></div>}
     </dl>}
     {q&&!pullback&&<small className="value-quote-source">{q.session} · {q.venue==='market-data-commercial'?'Market Data':q.venue} · {q.lookupOnly?t('Lookup only','僅供查價','照会のみ','조회 전용','Solo consulta'):options[7][1]}</small>}
     {!q&&c&&!pullback&&<small className="value-quote-source">{t('Account view','帳號可用報價','アカウントの価格','계정 가격','Precio de la cuenta')}</small>}
     {review&&<p className="value-risk">{options[8][1]} · {review.version} · {review.risk==='clear'?'#'+review.rank:t('Review risks','需複核風險','要確認','위험 검토','Revisar riesgos')}</p>}
     {split&&!pullback&&<p lang={lang} className="value-risk">{split[lang]}</p>}
     {negativeCash&&<p className="value-risk">{t('Negative trailing free cash flow. Check working capital and capital spending.','近十二個月自由現金流為負，需核對營運資金與資本支出。','直近のフリーキャッシュフローはマイナスです。','최근 잉여현금흐름이 음수입니다.','Flujo de caja libre negativo en los últimos doce meses.')}</p>}
     {model&&c&&c.price<model.bear/2&&<p className="value-risk">{t('Below half the bear estimate. Check earnings sustainability and the share basis.','收盤低於保守估值的一半，請複核獲利能否持續及每股計算基準。','弱気評価の半分未満。利益の持続性を確認。','보수적 가치의 절반 미만. 이익의 지속성을 확인하세요.','Por debajo de la mitad del valor pesimista. Revisa las ganancias.')}</p>}
     {!pullback&&model&&<details>
      <summary>{t('Assumptions, risks & calculator','估值依據、風險與價格試算','根拠・リスク・試算','근거, 위험 및 계산','Supuestos, riesgos y cálculo')}</summary>
      {c&&<p>{base} · {gap(t,c.discount)}<br/>{bear} · {gap(t,c.downsideCase)}</p>}
      {v?.filingDate&&<p>{t('Filing','申報日','提出日','공시일','Informe')} · {v.filingDate}</p>}
      <p lang={lang}>{v?.assumptions?.basis?.[lang]||v?.summary?.[lang]}</p>
      <p lang={lang}>{v?.invalidation?.[lang]}</p>
      <Estimate symbol={symbol} model={model} t={t} currency={currency}/>
     </details>}
    </article>;
   })}
  </div>
  {twCount>0&&market!=='US'&&!pullback&&<small lang="zh-Hant" className="value-credit">金融監督管理委員會證券期貨局 {feed?.sessions?.TW?.slice(0,4)} · <a href="https://data.gov.tw/dataset/11549">上市個股日成交資訊</a> · <a href="https://data.gov.tw/dataset/11371">上櫃股票收盤行情</a> · <a href="https://data.gov.tw/dataset/11764">個股日本益比與股價淨值比</a>。依<a href="https://data.gov.tw/license">政府資料開放授權條款第 1 版</a>釋出，依條款利用。本站整理交易日期、篩選代號並計算折價。</small>}
  {rows.length>limit&&<button className="btn" type="button" onClick={()=>setLimit(limit+20)}>{t('Show more','顯示更多','もっと見る','더 보기','Ver más')} · {limit} / {rows.length}</button>}
 </section>;
}
