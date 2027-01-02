'use client';
import {useEffect,useState,useMemo} from 'react';
import {screenState,screenSearch,screenParams,screenThresholds,screenRows,trialDiscount,discountCeiling,screenLabels,screenTitle} from './value-screen.mjs';
import type {DailyValuation,DailyValuations} from './portfolio-valuation';
import './value-screen.css';
import './value-screen-markets.css';
import {ValuationReasons} from './valuation-reasons';
import {SelectionNavigation} from './selection-navigation';
import {AI_SECTORS,findPublicInstrument,instrumentHref} from './instrument-catalog.mjs';
import {marketDirectory} from './world-listings.mjs';
import {sharedScreen} from './shared-screen.mjs';

export type ScreenFeed={day:string;archived:boolean;sessions:{US?:string;TW?:string};rows:Record<string,unknown>[]};

type Props={onRetryFeed:()=>void;onRetryCatalogue:()=>void;feed?:ScreenFeed|null;locale:string; day:string; usSession?:string|null; batch?:DailyValuations|null;
 values:ReadonlyMap<string,DailyValuation>; catalogue:{market:string;symbol:string;name:string}[];
 ranges:ReadonlyMap<string,unknown>; held:ReadonlySet<string>; watch:ReadonlySet<string>; initial:string; onTitle?:(value:string)=>void; fallback:boolean};
const money=(x:number)=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=(n:number)=>{
 const rounded=Number(n.toFixed(2));
 return (Number.isInteger(rounded)&&n!==rounded?String(n):rounded.toFixed(2))+'%';
};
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

export function PortfolioValueScreen({locale,day,usSession,batch,feed,values:original,catalogue,held,watch,ranges,initial,fallback,onTitle,onRetryFeed,onRetryCatalogue}:Props) {
 const t=words(locale);
 const [start]=useState(()=>screenState(new URLSearchParams(typeof window==='undefined'?'':window.location.search)));
 const [market,setMarket]=useState(start.market),[scope,setScope]=useState(start.scope),[query,setQuery]=useState('');
 const [venue,setVenue]=useState(start.venue),[sector,setSector]=useState(start.sector);
 const [mode,setKind]=useState(initial||'discount'),[threshold,setThreshold]=useState(start.threshold),[limit,setLimit]=useState(start.limit);
 const [showMissing,setShowMissing]=useState(false);
 const [drop,setDrop]=useState(10),[expanded,setExpanded]=useState(false);
 const [strictLow,setStrictLow]=useState(initial==='bear'),[strictHigh,setStrictHigh]=useState(initial==='bull');
 const pullback=mode==='pullback',cut=pullback?drop:threshold;
 const multiples=mode==='multiples',prices=mode==='closes'||multiples,ai=mode==='ai';
 const activeMarket=pullback?'US':multiples?'TW':market;
 const overview=!activeMarket&&!prices;
 const lowMode=mode==='bear'||mode==='discount',highMode=mode==='bull'||mode==='premium';
 const activeVenue=activeMarket==='TW'&&!multiples?venue:'';
 useEffect(()=>{
  const url=new URL(window.location.href);
  if(!url.searchParams.has('valueScreen'))return;
  for(const key of ['screenMarket','screenVenue','screenThreshold','screenScope','screenSector','screenLimit'])url.searchParams.delete(key);
  screenParams(mode,{market:activeMarket,venue:activeVenue,threshold,scope,limit,sector})
   .forEach((value,key)=>url.searchParams.set(key,value));
  if(url.href!==window.location.href)window.history.replaceState(window.history.state,'',url);
 },[mode,activeMarket,activeVenue,threshold,scope,limit,sector]);
 const {shared,resolved:values,conflicts}=useMemo(()=>sharedScreen(feed,day,batch,original,usSession),[feed,day,batch,original,usSession]);
 const quotes=[...shared.values()],twCount=quotes.filter(q=>q.market==='TW').length,usCount=quotes.length-twCount;
 const criteria={day,usSession,batch,values,catalogue,held:new Set(held),watch:new Set(watch),shared,ranges:new Map(ranges),scope,query,kind:mode,threshold:cut,sector};
 const {total,comparable,pending,missingRows,waiting,results,excludedFunds,scopeStocks,priceOnly,reasons,sectors,reviewStats}=screenRows({...criteria,market:activeMarket,venue:activeVenue});
 const aiReady=reviewStats.count>0;
 const markets=overview?(['TW','US'] as const).map(code=>({
  code,session:batch?.marketSessions?.[code],
  ...screenRows({...criteria,market:code,venue:code==='TW'?venue:''})
 })):[];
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
  ['bull',t('Bull case premium','樂觀仍高估','強気でも割高','낙관적 고평가','Prima optimista')],
  ['multiples',t('TWSE low multiples','上市低倍數','台湾低倍率','대만 저배수','Múltiplos bajos TWSE')]
 ];
 const label=options.find(([key])=>key===mode)?.[1]??'';
 const heading=['discount','premium','pullback'].includes(mode)?screenTitle(locale,mode):label;
 useEffect(()=>{onTitle?.(heading);},[heading,onTitle]);
 const change=(v:string)=>{
  setCustom(false);
  if(v==='discount'||v==='bear')setStrictLow(v==='bear');
  if(v==='premium'||v==='bull')setStrictHigh(v==='bull');
  setKind(v);setLimit(25);
 };
 const [custom,setCustom]=useState(false);
 const reset=()=>{setCustom(false);setExpanded(false);setScope('all');setMarket('');setQuery('');setKind('discount');setThreshold(20);setDrop(10);setLimit(25);setVenue('');setSector('');setStrictLow(false);setStrictHigh(false);};
 const showEstimates=lowMode&&!results.length&&waiting.length>0;
 const lookup=!prices&&!results.length&&!showEstimates&&!pullback&&!ai&&query.trim()&&priceOnly.length;
 const rows=overview||feed===undefined&&!pullback?[]:showEstimates?waiting:lookup?priceOnly:results;
 const choose=(k:string,m:string)=>{if(m!==activeMarket&&!m)setVenue('');setMarket(m);change(k);};
 const applyIntent=()=>{
  const request=screenSearch(query);
  if(!request)return;
  if(request.market){setMarket(request.market);}
  if(request.venue||request.market==='TW')setVenue(request.venue);
  if(request.threshold){setThreshold(request.threshold);setCustom(false);}
  change(request.kind);setQuery('');
 };
 const noPrice=t('No verified shared close yet.','尚無核對完成的共用收盤價。','確認済みの終値はまだありません。','확인된 공용 종가가 없습니다.','Aún no hay cierres verificados.');
 const aiPending=t('No verified AI ranking for this selection. Discounts use valuation rules.','目前範圍尚無可核對的 AI 排名。低估清單依估值折價排序。','AI 順位は検証待ちです。現在は割引率順です。','AI 순위 검증 전입니다. 현재 할인율 순으로 표시합니다.','IA pendiente de validación. El filtro actual ordena por descuento.');
 const base=t('Base value','基準估值','基準値','기준 가치','Valor base');
 const bear=t('Bear value','保守估值','弱気評価','보수적 가치','Valor pesimista');
 const close=t('Close','收盤','終値','종가','Cierre');
 const hold=t('Held','已持有','保有中','보유','En cartera');
 const waitingLabel=options[5][1];
 const allLabel=options[4][1];
 const hasFilters=scope!=='all'||(!!market&&!multiples)||!!query.trim()||!!sector||!!activeVenue;
 const loading=feed===undefined&&!pullback;
 const multiplesCount=quotes.filter(q=>q.venue==='TWSE'&&q.pe>0&&q.pe<=12&&q.pb>0&&q.pb<=1.5).length;
 const quotePending=prices&&!total&&(scopeStocks>0||!quotes.some(q=>(!activeMarket||q.market===activeMarket)&&(!activeVenue||q.venue===activeVenue)));
 const emptyMessage=activeVenue&&!query.trim()&&scope==='all'&&!sector&&!excludedFunds
  ?activeVenue+' · '+t('No verified exchange data in this selection','此範圍無已核對交易所資料','取引所データなし','거래소 자료 없음','Sin datos verificados de esta bolsa')
  :scope==='held'&&!held.size?t('No holdings yet. You can still search all stocks.','目前沒有持倉，仍可直接查詢全部涵蓋股票。','保有株がなくても全銘柄を検索できます。','보유 종목 없이도 전체 종목을 검색할 수 있습니다.','Puedes buscar acciones sin tener cartera.')
  :scope==='watch'&&!watch.size?t('Your watchlist is empty.','目前的個人觀察清單是空的。','ウォッチリストは空です。','관심 목록이 비어 있습니다.','Tu lista de seguimiento está vacía.')
  :activeMarket&&scope==='all'&&!query.trim()&&!sector&&!activeVenue&&!prices&&!pullback&&!ai?
   t('No verified valuation and close pair for this market yet. Check closing prices or switch markets.',
     '本期尚無可核對的估值與收盤價。可先查收盤價，或切換市場。',
     '評価と終値の組み合わせは未確認です。終値を確認するか市場を変更してください。',
     '검증된 평가와 종가 자료가 없습니다. 종가를 확인하거나 시장을 변경하세요.',
     'Aún faltan valoraciones y cierres verificados. Consulta los cierres o cambia de mercado.')
  :t('No stocks in this search.','此搜尋範圍沒有股票。','該当銘柄なし。','해당 종목 없음.','Sin acciones para esta búsqueda.');
 const missing=t('Insufficient data','資料不足','データ不足','자료 부족','Datos insuficientes');
 const unknown=t('Pending','待確認','未確認','확인 중','Pendiente');
 const pendingLabel=t('Not comparable','暫不可比','比較不可','비교 불가','No comparables');
 const comparableLabel=t('Comparable','可比較','比較可能','비교 가능','Comparables');
 const marketLabels={TW:t('Taiwan','台股','台湾株','대만','Taiwán'),US:t('U.S.','美股','米国株','미국','EE. UU.')};
 const reasonLabels:Record<string,string>={
  price:t('Awaiting close','待補收盤價','終値待ち','종가 대기','Falta cierre'),
  stale:t('Close date mismatch','收盤日不符','終値日不一致','종가 날짜 불일치','Cierre de otra fecha'),
  session:t('Verify session','交易日待核','取引日未確認','거래일 미확인','Sesión pendiente'),
  conflict:t('Conflicting prices','報價衝突','価格不一致','가격 충돌','Precios contradictorios'),
  basis:t('Verify split basis','每股價格與股數待核對','分割確認中','분할 확인 필요','Revisar desdoblamiento'),
  duplicate:t('Duplicate records','重複紀錄','重複','중복','Duplicados'),
  batch:t('Valuations pending','本期估值尚未核對完成','集計未確認','집계 미확인','Lote pendiente'),
  model:t('Model inputs incomplete','估值條件不足','評価資料不足','평가 자료 부족','Falta valoración'),
  range:t('Five-session data pending','五日區間待補','5日間のデータ待ち','5일 자료 대기','Falta el rango')
 };
 const bandLabels:Record<string,string>={
  deep:t('Deep discount','深度低估','大幅割安','큰 저평가','Descuento profundo'),
  discount:options[0][1],premium:options[2][1],
  extreme:t('Large premium','大幅高估','大幅割高','큰 고평가','Prima elevada'),
  within:t('Within 20%','未達兩側 20%','20% 未満','20% 미만','Dentro del 20%')
 };
 const reasonsText=(r:Record<string,number>)=>Object.entries(r).map(([key,n])=>reasonLabels[key]+' '+n).join(' · ');
 const sectorLabel=(key:string)=>{
  const entries=AI_SECTORS as Record<string,Record<string,string>>;
  return key==='unknown'?t('Unclassified','未分類','未分類','미분류','Sin clasificar'):(entries[key]?.[locale]||entries[key]?.en||key);
 };
 const showCut=lowMode||highMode||pullback||ai;
 const fundsOnly=!loading&&!overview&&scopeStocks===0&&excludedFunds>0;
 const emptyVenue=!loading&&!overview&&!!activeVenue&&!scopeStocks&&!excludedFunds;
 const clearVenue=<button type="button" className="btn" onClick={()=>{setVenue('');setLimit(25);}}>
  {t('All Taiwan exchanges','查看台股全部交易所','台湾の全取引所を見る','대만 전체 거래소 보기','Ver todas las bolsas de Taiwán')}</button>;
 const canBroaden=fundsOnly&&!!activeMarket&&(scope!=='all'||!!query.trim()||!!sector)&&
  screenRows({...criteria,market:activeMarket,venue:activeVenue,scope:'all',query:'',sector:''}).total>0;
 const fundGuide=(count:number,code:string)=>{
  // Only the public market goes into the link, never a holding, watchlist, or search term.
  const region=code==='US'||code==='TW'?code:'';
  const href='/'+locale+'/research/?type=etf'+(region?'&market='+region:'')+'#instrument-directory';
  return <div className="fund-guide">
   <strong>{t('ETFs only','目前篩選結果只有 ETF','ETFのみ','ETF만 해당','Solo ETF')} · {count}</strong>
   <p>{t('Stock rankings exclude ETFs. See fund profiles in the ETF directory.',
    'ETF 不列入個股排名。可到 ETF 目錄查看基金介紹。',
    'ETFは個別株の順位に含まれません。ETF一覧でファンド情報をご覧ください。',
    'ETF는 개별 주식 순위에서 제외됩니다. ETF 목록에서 펀드 정보를 확인하세요.',
    'Los ETF se excluyen de la clasificación de acciones. Consulta sus fichas en el directorio de ETF.')}</p>
   <a href={href} referrerPolicy="no-referrer">{region&&marketLabels[region]+' · '}{t('ETF directory','ETF 目錄','ETF一覧','ETF 목록','Directorio de ETF')} →</a>
  </div>;
 };
 const summaryMissing=!prices&&!pullback&&!ai&&!comparable;
 return <section className="value-screen" aria-label={label}>
  {!fundsOnly&&locale==='zh-hant'&&<SelectionNavigation threshold={threshold} market={screenParams(mode,{market:activeMarket,venue:activeVenue,threshold,scope,sector,limit})}/>}
  {fundsOnly&&<div className="value-notice"  aria-live="polite">
   {fundGuide(excludedFunds,activeMarket)}
   {canBroaden&&<button type="button" className="btn" onClick={()=>{
    setScope('all');setQuery('');setSector('');setLimit(25);
   }}>{t('Show stocks in this market','改看此市場的個股','この市場の個別株を見る','이 시장의 주식 보기','Ver acciones de este mercado')}</button>}
  </div>}
  {emptyVenue&&<div className="value-notice venue-empty" role="status">
   <strong>{emptyMessage}</strong>{clearVenue}
  </div>}
  {!loading&&!overview&&!fundsOnly&&total>0&&(lowMode||highMode)&&<p className="value-notice qp-summary" role="status">
   <strong>{activeMarket==='TW'?marketLabels.TW:marketLabels.US} · {batch?.marketSessions?.[activeMarket]||unknown} · {threshold}%</strong>
   <span>{comparableLabel} {comparable} / {total} · {pendingLabel} {pending}</span>
   <span>{results.length?label+' '+results.length+' · '+results[0].symbol:comparable?
     comparableLabel+' '+comparable+' · '+label+' 0':!total?emptyMessage:reasonsText(reasons)||missing}</span>
  </p>}
  <div className="value-panel">
   {!fundsOnly&&<>
   <p className="value-lead"><strong>{screenLabels(locale)[1]}</strong> · {lowMode&&<strong>{t('Ranked by valuation discount within each market','各市場內依估值折價排序','市場ごとに割引率順','시장별 평가 할인율순','Por descuento de valoración en cada mercado')} · </strong>}{multiples?
    t('P/E up to 12× and P/B up to 1.5×, both positive.','本益比 ≤ 12 倍、股價淨值比 ≤ 1.5 倍，兩者皆須為正。','PER 12倍以下、PBR 1.5倍以下、両方とも正。','PER 12배 이하, PBR 1.5배 이하, 모두 양수.','PER ≤ 12 y P/VC ≤ 1,5, ambos positivos.'):
    prices?t('Search by ticker or company to check the closing price and date.','輸入代號或公司名，查看最近核對的收盤價和交易日。','銘柄名かコードで終値と取引日を確認。','종목명이나 코드로 종가와 거래일을 검색하세요.','Busca el cierre y la fecha por empresa o símbolo.'):
    ai&&!aiReady?aiPending:pullback?
    t('Decline from the 5-session high. A decline alone cannot establish value.','比較收盤價與五日高點。跌幅本身無法判斷低估。','5日高値からの下落率。割安とは限りません。','5일 고점 대비 하락률로 저평가를 판단할 수 없습니다.','Caída desde el máximo de 5 sesiones. No mide valoración.'):
    t('Discount = 1 − close ÷ model value. This is not a forecast return.','折價率＝1 − 收盤價 ÷ 估值。折價不代表預期報酬。','割引率＝1 − 終値 ÷ 評価額。予想収益率とは異なります。','할인율＝1 − 종가 ÷ 평가액. 예상 수익률과 다릅니다.','Descuento = 1 − cierre ÷ valoración. No implica una rentabilidad esperada.')}</p>

   </>}
   <div className="value-shortcuts value-market-tabs" role="group" aria-label={t('Market','市場','市場','시장','Mercado')}>
    {['','TW','US'].map(code=><button key={code} type="button" aria-pressed={activeMarket===code}
      onClick={()=>choose(pullback||multiples||overview&&mode==='all'&&code?'discount':mode,code)}>
      {code==='TW'?marketLabels.TW:code==='US'?marketLabels.US:t('US & Taiwan','台美股總覽','米国・台湾','미국·대만','EE. UU. y Taiwán')}</button>)}
   </div>
   <div className="value-shortcuts value-directions" role="group" aria-label={t('Direction','方向','方向','방향','Dirección')}>
    <button type="button" aria-pressed={lowMode} onClick={()=>change(strictLow?'bear':'discount')}>{options[0][1]}</button>
    <button type="button" aria-pressed={highMode} onClick={()=>change(strictHigh?'bull':'premium')}>{options[2][1]}</button>
    <button type="button" aria-pressed={mode==='all'} onClick={()=>change('all')}>{allLabel}</button>
    <button type="button" aria-pressed={mode==='pending'} onClick={()=>change('pending')}>{pendingLabel}</button>
   </div>
   <div className="value-conditions">
    {showCut&&<label>{t('At least','至少','以上','최소','Mínimo')}
     <select value={custom&&!pullback?'custom':cut} onChange={e=>{
      const v=e.target.value;
      if(v==='custom'){setCustom(true);return;}
      setCustom(false);(pullback?setDrop:setThreshold)(Number(v));setLimit(25);
     }}>
      {(pullback?[5,10,15,20]:screenThresholds.includes(cut)?screenThresholds:[...screenThresholds,cut].sort((a,b)=>a-b)).map(n=><option key={n} value={n}>{n}%</option>)}
      {!pullback&&<option value="custom">{t('Custom %','自訂百分比','カスタム %','직접 선택 %','Personalizado %')}</option>}</select></label>}
    {showCut&&custom&&!pullback&&<form className="qp-custom-cut" onSubmit={e=>{
     e.preventDefault();
     const n=Number(new FormData(e.currentTarget).get('cut'));
     if(Number.isInteger(n)&&n>=1&&n<=90){setThreshold(n);setLimit(25);setCustom(false);}
    }}>
     <label>{t('Minimum','門檻','最小','최소','Mínimo')} (1–90%)
      <input key={threshold} autoFocus name="cut" type="number" inputMode="numeric" defaultValue={threshold} required min="1" max="90" step="1"/></label>
     <button type="submit">{t('Apply','套用','適用','적용','Aplicar')}</button>
    </form>}
   </div>
   {!loading&&overview&&<div className="value-markets" aria-live="polite">
    {markets.map(card=>{
     const {code,session}=card;
     const low=mode==='bear'?'bear':'discount',high=mode==='bull'?'bull':'premium';
     const lowCount=mode==='bear'?card.results.length:card.low,highCount=mode==='bull'?card.results.length:card.high;
     const known=card.comparable>0;
     return <article key={code}>
      <header><strong>{marketLabels[code]}{code==='TW'&&venue?' · '+venue:''}</strong>
       <span>{code==='TW'?'TWD':'USD'} · {session||unknown}</span></header>
      {!card.scopeStocks&&card.excludedFunds>0?fundGuide(card.excludedFunds,code):!card.total?
       <div className="scope-empty">{t('No stocks in this market for the current selection.','目前範圍在此市場沒有可列出的個股。','この条件に該当する銘柄はこの市場にありません。','이 시장에는 선택 조건에 해당하는 종목이 없습니다.','No hay acciones de este mercado en la selección.')}
        {code==='TW'&&venue&&clearVenue}</div>:<>
      <div className="value-totals">
       <button type="button" onClick={()=>choose(low,code)}>{low==='bear'?options[1][1]:options[0][1]} ≥ {threshold}%<b>{known?lowCount:unknown}</b></button>
       <button type="button" onClick={()=>choose(high,code)}>{high==='bull'?options[9][1]:options[2][1]} ≥ {threshold}%<b>{known?highCount:unknown}</b></button>
      </div>
      <button type="button" onClick={()=>choose('all',code)}>{comparableLabel} <b>{card.comparable} / {card.total}</b></button>
      <button type="button" onClick={()=>choose('pending',code)}>{pendingLabel} <b>{card.pending}</b></button>
      {(ai||mode==='waiting')&&<button type="button" onClick={()=>choose(mode,code)}>{label}<b>{ai&&!card.reviewStats.count?unknown:card.results.length}</b></button>}
      {card.excludedFunds>0&&<small>{t('ETFs excluded','另排除 ETF','対象外のETF','제외된 ETF','ETF excluidos')} {card.excludedFunds}</small>}
      <small>{card.total?reasonsText(card.reasons):t('No covered stocks','此範圍尚無收錄個股','対象銘柄なし','대상 종목 없음','Sin acciones incluidas')}</small>
      </>}
     </article>;
    })}
   </div>}
   {activeMarket==='US'&&venue&&<small>{venue} · {t('Taiwan filter paused','台股條件已暫停，切回台股可恢復','台湾条件を一時停止','대만 필터 일시 중단','Filtro de Taiwán en pausa')}</small>}
   {activeVenue&&<small>{activeVenue} · {t('Only identified listings included','只計入已確認交易所的標的','市場確認済みのみ','거래소 확인 종목만','Solo cotizaciones identificadas')}</small>}
   {!loading&&!overview&&!prices&&!pullback&&pending>0&&<div className="qp-checks">
    <details onToggle={event=>setShowMissing(event.currentTarget.open)}><summary>{pendingLabel} {pending} · {reasonsText(reasons)}</summary>
     {showMissing&&missingRows.slice(0,limit).map(row=>{
      const last=values.get(row.id)?.quote?.sessionDate;
      return <div key={row.id}>{row.symbol} · {reasonLabels[row.reason]} · {locale==='zh-hant'?'可查報價日':'Quote date'} {last&&last<=day?last:unknown}</div>;
     })}
     <button className="value-why" type="button" onClick={()=>change('pending')}>{pendingLabel} {pending} →</button>
    </details>
    <a href={'/'+locale+'/news/?group=official&market='+activeMarket}>{locale==='zh-hant'?'查看公告':'Disclosures'} →</a>
    <a href={'/'+locale+'/reports/?market='+activeMarket}>{locale==='zh-hant'?'可讀研究':'Research'} →</a>
   </div>}
   {!!activeVenue&&!emptyVenue&&<div>{clearVenue}</div>}
   {(query||sector||scope!=='all')&&<div className="value-shortcuts">
    {query&&<button type="button" onClick={()=>{setQuery('');setLimit(25)}}>{query} ×</button>}
    {sector&&<button type="button" onClick={()=>{setSector('');setLimit(25)}}>{sectorLabel(sector)} ×</button>}
    {scope!=='all'&&<button type="button" onClick={()=>{setScope('all');setLimit(25)}}>{locale==='zh-hant'?'解除持倉或自選範圍':'Clear ownership filter'} ×</button>}
   </div>}
   <div className={expanded?"value-fields is-open":"value-fields"} onChange={()=>setLimit(25)}>
    <button type="button" className="value-toggle" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)}>
     <span>{t('Filters','進階條件','絞り込み','필터','Filtros')} · {label}{!['pending','all','closes','multiples'].includes(mode)&&' ≥ '+cut+'%'}
      {sector?' · '+sectorLabel(sector):''}{market&&!pullback?' · '+market:''}{scope!=='all'?' · '+(scope==='outside'?t('Unheld','持倉外','保有外','미보유','Sin cartera'):scope==='held'?hold:t('Watchlist','觀察','ウォッチ','관심','Seguimiento')):''}</span>
     <span aria-hidden="true">{expanded?'−':'＋'}</span>
    </button>
    <label>{t('Ticker or company','代號或公司名','銘柄コード・会社名','종목 또는 회사명','Símbolo o empresa')}
     <input value={query} type="search" placeholder={locale==='zh-hant'?'輝達、2330':'NVDA, 2330'} maxLength={64} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();applyIntent();}}}/></label>
    {(lowMode||highMode)&&<button type="button" aria-pressed={mode==='bear'||mode==='bull'}
     onClick={()=>change(lowMode?(strictLow?'discount':'bear'):(strictHigh?'premium':'bull'))}>{lowMode?options[1][1]:options[9][1]}</button>}
    {activeMarket==='TW'&&!multiples&&<label>{t('Exchange','交易所','取引所','거래소','Bolsa')}
     <select value={venue} onChange={e=>{setVenue(e.target.value);setLimit(25);}}>
      <option value="">{t('All','全部','全体','전체','Todas')}</option>
      <option value="TWSE">{locale==='zh-hant'?'上市 TWSE':'TWSE'}</option>
      <option value="TPEx">{locale==='zh-hant'?'上櫃 TPEx':'TPEx'}</option>
     </select></label>}
    <label>{t('Screen','篩選方式','条件','필터','Filtro')}<select value={mode} onChange={e=>change(e.target.value)}>
     {options.map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
    <label>{t('Industry','產業','業種','업종','Sector')}<select value={sector} onChange={e=>setSector(e.target.value)}>
     <option value="">{t('All','全部','全体','전체','Todos')}</option>
     {[...new Set([...sectors,...(sector?[sector]:[])])].map(key=><option value={key} key={key}>{sectorLabel(key)}</option>)}
    </select></label>
    <label>{t('Coverage','範圍','範囲','범위','Cobertura')}<select value={scope} onChange={e=>setScope(e.target.value)}>
     <option value="all">{t('All covered stocks','全部涵蓋股票','対象全銘柄','전체 종목','Todas las acciones')}</option>
     <option value="outside">{t('Exclude holdings','排除持有公司','保有企業以外','보유 기업 제외','Excluir mi cartera')}</option>
     <option value="held">{t('Held only','只看持倉','保有株のみ','보유만','Solo en cartera')}</option>
     <option value="watch">{t('Watchlist only','只看觀察','ウォッチのみ','관심만','Solo seguimiento')}</option></select></label>
    {expanded&&<><a className="world-index" href={marketDirectory(locale)}>
    {t('Stock directory · US, Europe, Japan, Korea and Taiwan','股票目錄 · 美股、歐股、日股、韓股、台股','銘柄一覧 · 米国・欧州・日本・韓国・台湾','주식 목록 · 미국·유럽·일본·한국·대만','Acciones de EE. UU., Europa, Japón, Corea y Taiwán')} →
   </a></>}
    <button type="button" className="btn" onClick={reset}>{t('Reset','重設條件','リセット','초기화','Restablecer')}</button>
   </div>
   {!fundsOnly&&!emptyVenue&&(loading||total>0||prices||ai)&&<div className="value-count" role="status">
    {loading?<strong>{t('Checking shared closes…','正在核對共用收盤價…','終値を確認中…','종가 확인 중…','Verificando los cierres…')}</strong>:<>
    {!overview&&<strong>{label} {showCut?'≥ '+cut+'% · ':''}{(summaryMissing&&mode!=='waiting'&&mode!=='pending')||ai&&!aiReady||quotePending?unknown:results.length}</strong>}
    {!prices&&!overview&&total>0&&<><span>{t('Comparable','可比較','比較可能','비교 가능','Comparables')} {comparable} / {total}</span>
    {!pullback&&<span>{waitingLabel} {waiting.length}</span>}
    <span>{missing} {pending-waiting.length}</span></>}
    {multiples&&total>0&&<span>{t('With both ratios','兩項比率齊全','両指標あり','두 지표 보유','Con ambos múltiplos')} {total}</span>}
    {prices&&!multiples&&total>0&&<span>{t('Paired with a valuation','其中有可比較估值','評価付き','가치 평가 있음','Con valoración')} {comparable}</span>}
    {total>0&&excludedFunds>0&&(scope==='watch'||scope==='held')&&<span>{t('ETFs excluded','另排除 ETF','対象外のETF','제외된 ETF','ETF excluidos')} {excludedFunds}</span>}
    </>}
   </div>}
   {!fundsOnly&&<>
   <small className="value-dates"><span>{t('Research date','研究日期','調査日','연구일','Fecha de estudio')} {day}</span>
    {batch?.day&&batch.day!==day&&<span>{t('Valuation batch','估值批次','評価バッチ','평가 배치','Lote de valoración')} {batch.day}</span>}
    <span>{t('Target session','目標交易日','対象取引日','대상 거래일','Sesión objetivo')}</span>
    {!multiples&&(pullback||market!=='TW')&&<span>US {usSession||batch?.marketSessions?.US||unknown}</span>}
    {!pullback&&market!=='US'&&<span>TW {batch?.marketSessions?.TW||unknown}</span>}</small>
   <div className="value-coverage">
    <button type="button" onClick={()=>choose('closes',activeMarket)} aria-pressed={mode==='closes'}>
     {options[7][1]} · TW {feed===undefined?'…':twCount||unknown} / US {feed===undefined?'…':usCount||unknown} →</button>
    <button type="button" onClick={()=>choose('ai',activeMarket)} aria-pressed={ai}>
     {aiReady?options[8][1]:t('AI · pending','AI · 待驗證','AI · 検証待ち','AI · 검증 대기','IA · pendiente')} →</button>
   </div>
   {feed===null&&<small role="status">{t('Shared quotes unavailable. Saved estimates are still shown.','共用行情暫時無法讀取，仍可查看已存估值。','共通終値を取得できません。','공용 종가를 불러올 수 없습니다.','Cierres no disponibles. Se mantienen las valoraciones.')}
    <button type="button" className="btn" onClick={onRetryFeed}>{t('Retry quotes','重試行情','価格を再取得','시세 재시도','Reintentar precios')}</button></small>}
   {!!conflicts.size&&<small>{t('Conflicting prices excluded','已排除報價衝突','価格不一致を除外','가격 충돌 제외','Precios en conflicto excluidos')} · {conflicts.size}</small>}
   {multiples&&<p>{t('TWSE · 0 < P/E ≤ 12 and 0 < P/B ≤ 1.5, in ticker order. Check profits and debt before drawing conclusions.','按股票代號排列。低倍數只是研究線索，仍要核對獲利與負債。','台湾上場株の正の PER ≤ 12、PBR ≤ 1.5。割安の確証ではありません。','대만 상장주 양수 PER ≤ 12, PBR ≤ 1.5. 저평가 확정은 아닙니다.','TWSE · PER y P/VC positivos hasta 12 y 1,5. No confirma infravaloración.')}</p>}
   {prices&&feed&&!quotes.some(q=>q.venue==='TPEx')&&!multiples&&market!=='US'&&<small>{t('TPEx close not verified.','上櫃行情尚未核對完成，未列入本次查詢。','店頭市場の終値は未確認です。','장외시장 종가 미확인.','TPEx pendiente de verificación.')}</small>}
   {prices&&!multiples&&<p>{t('Same-session prices. A close alone cannot establish undervaluation.','可搜尋代號或公司。只有收盤價、缺少估值的股票不列入低估排名。','終値のみの銘柄は割安順位に含めません。','종가만 있는 종목은 순위에서 제외됩니다.','Un cierre sin valoración no entra en la clasificación.')}</p>}
   {prices&&!multiples&&market!=='TW'&&feed&&!usCount&&<small>{t('U.S. shared prices await a verified feed.','美股共用行情待確認授權及資料，個人報價不會共用。','米国のデータは確認待ちです。','미국 공용 가격은 확인 대기 중입니다.','Cierres de EE. UU. pendientes de verificación.')}</small>}
   {prices&&quotes.some(q=>q.lookupOnly)&&<small>{t('Live lookup only rows are excluded from ranking.','標示「僅供查價」的即時查詢結果未入庫，不用於排名。','照会のみの価格は順位から除外します。','조회 전용 데이터는 순위에서 제외됩니다.','Los datos solo de consulta no se clasifican.')}</small>}
   {ai&&!loading&&<section className="qp-ai-evidence" aria-label={options[8][1]}>
    <h3>{t('AI review coverage','AI 複核進度','AI 検証状況','AI 검토 현황','Cobertura de IA')}</h3>
    <p>{t('Observation window: 60 trading sessions','觀察期 60 個交易日','観測期間 60 営業日','관찰 기간 60거래일','Observación de 60 sesiones')}</p>
    {(overview?markets:[{code:activeMarket,reviewStats,comparable}]).map(({code,reviewStats:stats,comparable:n})=>
     <div className="qp-ai-row" key={code}>
      <b>{code==='TW'?marketLabels.TW:marketLabels.US}</b>
      <span>{t('Reviewed / comparable','已複核／可比較','検証済み／比較可能','검토 완료 / 비교 가능','Revisadas / comparables')}　{n?stats.count+' / '+n:unknown}</span>
      {stats.count>0&&<><span>{t('Risk flags','風險待查','リスク確認','위험 검토','Riesgos')}　{stats.flagged}</span>
       <span>{t('Model','模型版本','モデル','모델','Modelo')}　{stats.versions.join(', ')}</span></>}
     </div>)}
    <p>{t('Accuracy is unavailable. This report has no verified outcomes from completed windows.','預測正確率待確認。本期資料未提供已到期且核對完成的預測結果。','検証済みの実績がないため、予測精度は未確認です。','검증된 만기 결과가 없어 예측 정확도는 확인 중입니다.','Precisión pendiente. Faltan resultados verificados al cierre del periodo.')}</p>
    <p>{t('Rankings require a verified close, comparable valuation and no outstanding risk flag.','排名限同日收盤與估值可比、通過複核且沒有待查風險的個股。','終値と評価を照合し、要確認銘柄を除外します。','당일 종가와 가치 평가가 확인된 종목만 순위를 표시합니다.','Solo se clasifican valores comparables, verificados y sin alertas pendientes.')}</p>
   </section>}
   </>}
   {fallback&&<p role="status">{t('Using the backup stock list. Coverage may be limited.','目前使用備用清單，涵蓋範圍可能較小。','予備リストを使用中。','예비 목록 사용 중.','Se usa la lista de respaldo.')}
    <button type="button" className="btn" onClick={onRetryCatalogue}>{t('Retry list','重試清單','一覧を再取得','목록 재시도','Reintentar lista')}</button></p>}
  </div>
  {!loading&&!overview&&!fundsOnly&&!emptyVenue&&!results.length&&<div className="value-notice">
   <strong>{ai&&!aiReady?options[8][1]+' · '+t('Pending','待驗證','検証中','검증 대기','Pendiente'):
    multiples&&!total&&(scopeStocks>0||!query&&scope==='all')?(feed===undefined?t('Loading…','載入中…','読込中…','로딩 중…','Cargando…'):t('Both ratios must match the session.','目前沒有同日且兩項比率齊全的資料。','同日の指標なし。','같은 날짜의 자료 없음.','Faltan múltiplos de la misma fecha.')):
    multiples&&total?t('No matches.','沒有符合兩項條件的股票。','該当なし。','해당 없음.','Sin resultados.'):
    quotePending?noPrice:prices&&!total&&!hasFilters?(feed===undefined?t('Loading…','載入中…','読込中…','로딩 중…','Cargando…'):noPrice):
    !total&&!hasFilters&&!batch&&!feed?t('Waiting for current data.','等待本期資料。','最新データ待ち。','최신 데이터 대기 중.','Esperando datos actuales.'):
    !total?emptyMessage:
    pullback&&!comparable?t('No verified U.S. ranges.','沒有已核對的美股五日區間。','米国株の範囲データなし。','미국 가격 범위 없음.','Sin rangos verificados.'):
    !comparable?t('There is no verified price and valuation pair yet.','本期尚未配對到完整估值與同日收盤價，暫時無法判定價差。','評価額と終値の組み合わせがありません。','일치하는 종가와 평가액 없음.','No hay valoración y cierre comparables.'):
    t('Compared '+comparable+' stocks · 0 matches.','已比較 '+comparable+' 檔，符合 0 檔。',comparable+' 銘柄を比較、該当 0 件。',comparable+'개 비교, 일치 0개.','Comparadas '+comparable+' acciones, 0 coincidencias.')}</strong>
   {!total&&hasFilters&&<button type="button" className="btn" onClick={()=>{setScope('all');setMarket('');setVenue('');setSector('');setQuery('');setLimit(25);setExpanded(false);setKind(mode);}}>
    {t('Show all covered stocks','查看全部涵蓋股票','対象全銘柄を表示','전체 종목 보기','Ver todas las acciones')}</button>}
   {(ai||prices)&&<button type="button" className="btn" onClick={reset}>{screenTitle(locale,'discount')} →</button>}
   {!ai&&!pullback&&!prices&&!!total&&!comparable&&!waiting.length&&!lookup&&<button type="button" className="btn" onClick={()=>change('closes')}>{options[7][1]} →</button>}
   {mode==='discount'&&!comparable&&market!=='US'&&scope==='all'&&!query&&<button type="button" className="btn" onClick={()=>choose('multiples','TW')}>{options[10][1]}{multiplesCount>0?' ('+multiplesCount+')':''} →</button>}
   {showEstimates&&<p>{t('Below are model values awaiting prices. The threshold is a calculation, not a quote.','下方列出待補價的股票。門檻價是依估值推算的價格，尚未確認低估。','以下は終値待ちの試算で、実際の株価とは異なります。','아래는 종가 대기 중인 계산값입니다.','Los siguientes umbrales son cálculos pendientes de cierre.')}</p>}
   {!!comparable&&!pullback&&!ai&&<button type="button" className="btn" onClick={()=>change('all')}>{allLabel} ({comparable})</button>}
   {!!total&&!comparable&&!waiting.length&&!pullback&&!prices&&!ai&&<button type="button" className="btn" onClick={()=>change('pending')}>{options[6][1]}</button>}
  </div>}
  {!overview&&!prices&&!!results.length&&!!waiting.length&&!['pending','waiting'].includes(mode)&&<button type="button" className="text-link" onClick={()=>change('waiting')}>{waitingLabel} ({waiting.length}) →</button>}
  <div className="value-list">
   {rows.slice(0,limit).map(({id,symbol,name,owned,related,market:venue,comparison:c,model,close:q,review,reason,band,venue:listingVenue})=>{
    const v=values.get(id),currency=venue==='TW'?'TWD':'USD',lang=locale==='zh-hant'?'zh':'en';
    const ceiling=!c&&model&&lowMode?discountCeiling(mode==='bear'?model.bear:model.base,threshold):null;
    const split=v?.missingDetails?.find(x=>x.key==='split-basis');
    const negativeCash=model&&v?.inputs?.some(input=>input.key==='cashFlow'&&input.value<0);
    const profile=findPublicInstrument(symbol);
    const alternative=highMode?c?.upsideCase:c?.downsideCase;
    const bull=t('Bull value','樂觀估值','強気評価','낙관적 가치','Valor optimista');
    const headline=prices&&!c&&q?money(q.close)+' '+currency:c?pullback?t('Pullback','回落','下落率','하락률','Caída')+' '+pct(c.discount):gap(t,mode==='bear'?c.downsideCase:mode==='bull'?c.upsideCase:c.discount):reasonLabels[reason]||missing;
    return <article className="value-card" key={id}>
     <header><div><b>{profile&&profile.market.startsWith(venue+'-')?<a id={'screen-'+id} href={instrumentHref(locale==='zh-hant'?locale:'en',symbol)+'?screenThreshold='+threshold}>{symbol} ↗</a>:symbol}</b> <small>{venue}{venue==='TW'&&listingVenue?' · '+listingVenue:''}{id==='US:TSM'?' · ADR':''} · {currency}{owned?' · '+hold:related?' · '+t('Same issuer held','持有同公司其他股別','同社保有','같은 기업 보유','Mismo emisor en cartera'):''}</small>
       {name!==symbol&&<div>{name}</div>}</div><strong className={c?'value-badge':'value-muted'}>{headline}</strong></header>
     {c&&model&&!pullback&&<ValuationReasons locale={locale} symbol={symbol} price={c.price} currency={currency} day={day}
       session={c.session} model={model} method={v?.method} mode={mode} threshold={threshold}
       basis={v?.assumptions?.basis?.[lang]||v?.summary?.[lang]} risk={v?.invalidation?.[lang]} inputs={v?.inputs}/>}
     {!c&&!prices&&reason==='stale'&&v?.quote&&<small>{t('Last quote','前次報價','前回','최근 가격','Última cotización')} {v.quote.sessionDate} · {reasonLabels.stale}</small>}
     {!c&&!prices&&reason==='model'&&v?.missingDetails?.[0]?.[lang]&&<p className="value-risk" lang={lang}>{v.missingDetails[0][lang]}</p>}
     {prices&&q?.pe&&q?.pb&&<dl><div><dt>{t('P/E','本益比','PER','PER','PER')}</dt><dd>{money(q.pe)}×</dd></div><div><dt>{t('P/B','股價淨值比','PBR','PBR','P/VC')}</dt><dd>{money(q.pb)}×</dd></div></dl>}
     {(!c||pullback)&&(c||model||q&&!prices)&&<dl>
      {!c&&q&&!prices&&<div><dt>{close} · {q.session}</dt><dd>{money(q.close)}</dd></div>}
      {c&&<div><dt>{close} · {c.session}</dt><dd>{money(c.price)}</dd></div>}
      {model&&<><div><dt>{base}</dt><dd>{money(model.base)}</dd></div><div><dt>{highMode?bull:bear}</dt><dd>{money(highMode?model.bull:model.bear)}</dd></div></>}
      {ceiling!==null&&<div><dt>{t('Maximum price','折價門檻價','上限価格','최대 가격','Precio máximo')} {threshold}%</dt><dd>≤ {money(ceiling)}</dd></div>}
      {pullback&&c&&<div><dt>{t('Five-session high','五日高點','5日高値','5일 고점','Máximo de 5 sesiones')}</dt><dd>{money(c.high)}</dd></div>}
     </dl>}
     {q&&!pullback&&<small className="value-quote-source">{q.session} · {q.venue==='market-data-commercial'?'Market Data':q.venue} · {q.lookupOnly?t('Lookup only','僅供查價','照会のみ','조회 전용','Solo consulta'):options[7][1]}</small>}
     {!q&&c&&!pullback&&<small className="value-quote-source">{t('Account view','帳號可用報價','アカウントの価格','계정 가격','Precio de la cuenta')}</small>}
     {review&&<p className="value-risk">{options[8][1]} · {review.version} · {t('Price date','價格日','価格日','가격 기준일','Fecha de precio')} {c?.session} · {review.risk==='clear'?'#'+review.rank:t('Review risks','需複核風險','要確認','위험 검토','Revisar riesgos')}</p>}
     {split&&!pullback&&<p lang={lang} className="value-risk">{split[lang]}</p>}
     {negativeCash&&<p className="value-risk">{t('Negative trailing free cash flow. Check working capital and capital spending.','近十二個月自由現金流為負，需核對營運資金與資本支出。','直近のフリーキャッシュフローはマイナスです。','최근 잉여현금흐름이 음수입니다.','Flujo de caja libre negativo en los últimos doce meses.')}</p>}
     {model&&c&&c.price<model.bear/2&&<p className="value-risk">{t('Below half the bear estimate. Check earnings sustainability and the share basis.','收盤低於保守估值的一半，請複核獲利能否持續及每股計算基準。','弱気評価の半分未満。利益の持続性を確認。','보수적 가치의 절반 미만. 이익의 지속성을 확인하세요.','Por debajo de la mitad del valor pesimista. Revisa las ganancias.')}</p>}
     {!pullback&&model&&<details>
      <summary>{c&&locale==='zh-hant'?'自訂價格試算':t('Assumptions, risks & calculator','估值依據、風險與價格試算','根拠・リスク・試算','근거, 위험 및 계산','Supuestos, riesgos y cálculo')}</summary>
      {c&&<p>{base} · {gap(t,c.discount)}<br/>{bear} · {gap(t,c.downsideCase)}<br/>{bull} · {gap(t,c.upsideCase)}</p>}
      {v?.filingDate&&<p>{t('Filing','申報日','提出日','공시일','Informe')} · {v.filingDate}</p>}
      {!c&&<p lang={lang}>{v?.assumptions?.basis?.[lang]||v?.summary?.[lang]}</p>}
      {!c&&<p lang={lang}>{v?.invalidation?.[lang]}</p>}
      <Estimate symbol={symbol} model={model} t={t} currency={currency}/>
     </details>}
    </article>;
   })}
  </div>
  {twCount>0&&market!=='US'&&!pullback&&<small lang="zh-Hant" className="value-credit">金融監督管理委員會證券期貨局 {feed?.sessions?.TW?.slice(0,4)} · <a href="https://data.gov.tw/dataset/11549">上市個股日成交資訊</a> · <a href="https://data.gov.tw/dataset/11371">上櫃股票收盤行情</a> · <a href="https://data.gov.tw/dataset/11764">個股日本益比與股價淨值比</a>。依<a href="https://data.gov.tw/license">政府資料開放授權條款第 1 版</a>釋出，依條款利用。本站整理交易日期、篩選代號並計算折價。</small>}
  {rows.length>limit&&<button className="btn" type="button" onClick={()=>setLimit(limit+25)}>{t('Show more','顯示更多','もっと見る','더 보기','Ver más')} · {limit} / {rows.length}</button>}
 </section>;
}
