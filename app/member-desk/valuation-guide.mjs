import {money,shortReason} from './action-guide.mjs';
import {valuationDecision} from '../portfolio-valuation-view.mjs';

const positive=n=>Number.isFinite(n)&&n>0;
const pct=n=>Number(n.toFixed(1))+'%';
const multiple=n=>Number(n.toFixed(1))+' 倍';
const checks={
 NVDA:'看資料中心需求與毛利率',OVV:'看油氣售價與鑽井成本',MU:'留意記憶體價格週期',
 DELL:'看伺服器毛利率',GOOGL:'看雲端投資回收',GOOG:'看雲端投資回收',
 LMT:'看合約成本與交付進度',WDAY:'看訂閱收入與股份給付',QCOM:'看晶片與授權獲利'
};
const drivers={
 NVDA:'若雲端客戶縮減資料中心支出，或新晶片毛利率下滑，獲利還能跟上預估嗎？',
 OVV:'若油氣實現售價下滑，扣除鑽井支出後還能留下多少現金？',
 SMCI:'應收帳款能否收回、庫存能否消化？先核對營運現金流能否轉正。',
 MU:'若記憶體售價回落，這一年的獲利能否延續到下一個週期？',
 DELL:'若 AI 伺服器出貨增加，扣掉零組件成本後的毛利能否同步成長？',
 GOOGL:'雲端和廣告收入帶來的現金，能否趕上資料中心投資？',
 GOOG:'雲端和廣告收入帶來的現金，能否趕上資料中心投資？',
 QCOM:'手機晶片和授權業務能否帶來足夠獲利，支撐目前的股價？',
 WDAY:'訂閱收入能否如期入帳？扣除股份給付後，每股現金流能否跟上？',
 LMT:'固定價格合約若出現成本超支，交付進度與利潤率會受到多少影響？'
};

// Preserve the saved entry tier. A conservative comparison changes the valuation,
// never the official signal, the saved position or the screen's inclusion cutoff.
export function priceGuide(x){
 if(!x.c||!positive(x.close)||!x.model?.levels)return null;
 const m=x.model;
 const signal=x.gate??valuationDecision(m,x.day,x.session);
 const reducing=signal.action==='reduce';
 const stage=signal.stage||'firstBuy';
 const limit=m.levels[stage],base=m.scenarios?.base;
 if(!positive(limit)||!positive(base)||!positive(m.levels.trim))return null;
 const margin=Math.round(100*(1-limit/base));
 const stress=positive(m.scenarios.bear)&&margin>0&&margin<100&&Math.abs(base*(1-margin/100)-limit)<=.00501?
  Math.round(m.scenarios.bear*(100-margin))/100:null;
 const reached=x.close<=limit;
 const alternative=!reducing&&reached&&positive(stress)?
  '保守試算 '+money(x,stress)+' 以下'+(x.close<=stress?'，也已到價':'，尚未到價'):'';
 const entry=money(x,limit)+' 以下',trim=money(x,m.levels.trim)+' 以上';
 const title=x.owned?'加碼觀察價':'買入觀察價';
 return {stage,limit,reducing,reached,entry,trim,margin,stress,alternative,title,
  label:reducing?'減碼觀察價':title,
  value:reducing?trim:entry,
  summary:reducing?trim:x.owned&&!reached?'加碼 '+entry:entry};
}

function cashText(x,value){
 const unit=x.market==='TW'?'台幣':'美元';
 const abs=Math.abs(value);
 const scale=abs>=1e8?1e8:abs>=1e4?1e4:1;
 return (value<0?'負 ':'')+(abs/scale).toLocaleString('zh-TW',{maximumFractionDigits:2})+
  (scale===1e8?' 億':scale===1e4?' 萬':' ')+unit;
}

// Verify the displayed EPS and multiple against the same day's saved scenario.
// An older snapshot can still show price bands without fabricated fundamentals.
export function scenarioEvidence(x,conservative=false){
 const m=x.model,f=m?.evidence;
 if(!x.c||!m?.scenarios)return null;
 const growth=conservative?f?.bearGrowth:m.growth;
 const factor=conservative?f?.bearMultiple:m.multiple;
 const value=conservative?m.scenarios.bear:m.scenarios.base;
 const profit=positive(f?.baseEps)&&Number.isFinite(growth)?f.baseEps*(1+growth):null;
 if(!positive(profit)||!positive(factor)||!positive(value)||Math.abs(profit*factor-value)>.00501)return null;
 return {growth,factor,profit,pe:x.close/profit};
}
export function thesis(x,conservative=false){
 const p=priceGuide(x);
 if(!p)return {title:x.fund?'基金看配置':'暫不估值',brief:x.fund?'對照淨值與追蹤指數':x.why,
  focus:x.fund?shortReason(x):'暫無觀察價',risk:x.fund?'核對基金淨值及原訂配置比例。':'待資料補齊後再判斷。',warning:false};
 const m=x.model, f=m.evidence??{};
 const {bear,base,bull}=m.scenarios;
 const {freeCash,operatingCash,capex,revenueGrowth:rev,baseEps:eps}=f;
 const scenarioFacts=scenarioEvidence(x,conservative);
 const {profit,pe,factor,growth:rate}=scenarioFacts??{};
 const negative=freeCash<0;
 const spending=positive(operatingCash)&&positive(capex)&&capex/operatingCash>=.8;
 const valuation=conservative?bear:base;
 const expensive=x.close>valuation;
 const cheap=x.close<bear;
 const warning=negative||spending;
 const curated=x.symbol==='WDAY'&&m.method==='workday-forward-eps';
 const growth=Number.isFinite(rev)?(curated?'訂閱營收':'營收')+(rev===0?'與去年同期持平':(rev>0?'年增 ':'年減 ')+pct(Math.abs(rev))):'';
 const cash=Number.isFinite(freeCash)?'近一年自由現金流為'+(freeCash<0?'':' ')+cashText(x,freeCash):'';
 const burden=spending?'資本支出占營業現金流 '+pct(100*capex/operatingCash):'';
 const support=[growth,cash].filter(Boolean).join('，');
 const relation=x.close===valuation?'等於':expensive?'高於':'低於';
 const scenario=cheap?'低於保守估值 '+money(x,bear):x.close>bull?'高於樂觀估值 '+money(x,bull):
  x.close===base?'接近基準估值':expensive?'仍在樂觀估值以內':'保守情境下沒有折價';
 const comparison=pe?(conservative?'保守情境':'基準模型')+'假設每股盈餘'+(rate===0?'持平':(rate<0?'減少 ':'成長 ')+pct(100*Math.abs(rate)))+
  '，一年後每股賺 '+money(x,profit)+'。按這份預估，收盤價相當於 '+multiple(pe)+'獲利，'+relation+'模型採用的 '+multiple(factor)+'。':
  '收盤價'+relation+(conservative?'保守估值 ':'基準估值 ')+money(x,valuation)+'。';
 const adjusted=Number.isFinite(f.normalizedEps)&&positive(f.reportedEps)&&f.normalizedEps===eps;
 const basis=adjusted?'扣除'+(x.symbol==='QCOM'?'一次性稅務利益':'調整項目')+'後，每股盈餘從 '+money(x,f.reportedEps)+' 降至 '+money(x,eps)+'。':
  curated?'基期採調整後每股盈餘，第四季為預估值。':'';
 const discount=pct(Math.abs(x.c.downsideCase));
 const buffer=cheap?'收盤低於保守估值 '+discount:scenario;
 const brief=negative?'自由現金流為負':adjusted?'剔除一次性收益後，'+scenario:
  spending?burden:cheap&&checks[x.symbol]?buffer:cheap&&growth?growth+'，'+buffer:scenario;
 const focus=negative?'自由現金流為負':spending?'資本支出偏高':adjusted?'獲利已經調整':growth||scenario;
 const risk=drivers[x.symbol]??(negative?'下一期營業現金流能否支應資本支出？':
  spending?'若投資支出維持高檔，還有多少現金能留給股東？':
  expensive&&positive(m.multiple)?'維持模型本益比，每股要賺 '+money(x,x.close/m.multiple)+' 才能支撐收盤價。下期財報能支持嗎？':
  rev<0?'營收下滑時，利潤率能否支撐每股盈餘？':
  cheap?'若成長放緩，現金流能否支撐目前的獲利水準？':'若獲利低於預期，保守估值還有多少空間？');
 const caveat=negative?'自由現金流仍為負，折價可能反映現金壓力。':spending?burden+'。':
  !conservative&&m.growth>=.18?'模型已用到 18% 的獲利成長上限。':!conservative&&!expensive&&!cheap?'改採保守估值後，折價消失。':'';
  const check=negative?'先查收款與庫存':checks[x.symbol]??'';
 const lens=[growth,check].filter(Boolean).join(' · ');
 const underStress=cheap?x.close<=p.stress?'保守估值仍有 '+discount+' 折價，符合這一階的條件。':
  '保守估值仍有 '+discount+' 折價，但未達這一階的 '+p.margin+'%。':'改用保守估值，收盤已無折價。';
 return {title:conservative?'換成保守估值，還便宜嗎？':expensive?'為什麼可能偏貴':x.close===base?'價格接近基準':negative?'折價很深，獲利品質仍待確認':'為什麼可能低估',
  brief,focus,check,lens,underStress,warning,risk:caveat+risk,support:support?support+'。':'',basis,comparison,profit:profit??null,pe,scenario};
}

export function reviewLine(x){
 const p=priceGuide(x),t=thesis(x);
 if(!p)return t.brief+'。'+t.risk;
 const extra=p.reducing?'回落至 '+p.entry+'再看加碼。':p.alternative?p.alternative+'。':'';
 return p.label+' '+p.value+'。'+extra+t.brief+'。'+t.risk;
}
