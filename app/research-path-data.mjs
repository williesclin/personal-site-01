import {coreEtfCases} from './core-etf-cases.mjs';
const bi=(en,zh)=>({en,'zh-hant':zh});
export const REVIEWED='2026-09-25';
export const researchCases=[
 {id:'inflation',date:'2026-09-11',period:'2026-08',market:'US',source:'BLS',url:'https://www.bls.gov/news.release/archives/cpi_09112026.htm',title:bi('U.S. inflation: costs and discount rates','美國通膨：成本與折現率'),fact:bi('August CPI: +3.4% year over year; +0.4% seasonally adjusted month over month.','8 月 CPI：年增 3.4%，季調後月增 0.4%。'),mechanism:bi('Research hypothesis: persistent inflation may affect input costs, purchasing power and policy rates. Higher discount rates can reduce the present value of distant earnings. The release alone does not establish a stock-price direction.','研究假設：持續通膨可能影響投入成本、購買力與政策利率；折現率上升可能降低遠期獲利現值。單一數據不能判定股價方向。'),question:bi('Can revenue growth and margins absorb cost pressure? Compare cash generation with growth exposure.','營收成長與利潤率能否吸收成本壓力？比較現金創造能力與成長股曝險。'),symbols:['NVDA','MSFT','AMD','IVV','QQQM','SGOV'],risk:bi('Rate expectations may already be priced in; company fiscal periods differ.','利率預期可能已反映於價格；公司會計期間不同。')},
 {id:'policy-rates',date:'2026-09-16',period:'2026-09-16',market:'US',source:'Federal Reserve',url:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260916a.htm',title:bi('Policy rates: funding and valuation','政策利率：融資與估值'),fact:bi('The FOMC raised its target range to 3.75–4.00%.','FOMC 將目標利率區間調升至 3.75–4.00%。'),mechanism:bi('Research hypothesis: funding costs and discount rates affect capital spending and valuation. Short-duration bills and broad bonds have different rate sensitivity; a rate change does not guarantee their returns.','研究假設：融資成本與折現率影響資本支出及估值。短期國庫券與廣泛債券的利率敏感度不同，升降息不保證報酬方向。'),question:bi('Compare operating cash flow and capital spending, then examine bond duration and currency exposure.','先比較營業現金流與資本支出，再檢查債券存續期間及幣別曝險。'),symbols:['MSFT','AMZN','ORCL','SGOV','BND','IVV'],risk:bi('Credit risk, reinvestment risk and currency risk remain distinct.','信用、再投資與匯率風險必須分別判讀。')},
 {id:'taiwan-inflation',date:'2026-09-08',period:'2026-08',market:'TW',source:'DGBAS',url:'https://www.stat.gov.tw/News_Content.aspx?n=2668&s=236675',title:bi('Taiwan inflation and local equity exposure','台灣通膨與本地股票曝險'),fact:bi('August Taiwan CPI increased 2.04% year over year.','台灣 8 月 CPI 年增 2.04%。'),mechanism:bi('Research hypothesis: domestic prices affect real purchasing power and costs. Taiwan equity ETFs also carry exporter, technology and currency exposures that domestic CPI alone cannot explain.','研究假設：國內物價影響實質購買力與成本。台股 ETF 同時承擔出口、科技與匯率曝險，不能只用國內 CPI 解釋。'),question:bi('Compare 0050 and 006208 by exposure and fee definitions, then inspect issuer holdings and TWD risk.','比較 0050 與 006208 的投資範圍及費用定義，再查看發行機構持股與新台幣風險。'),symbols:['0050','006208','SMH','IVV'],risk:bi('Shared index exposure does not imply identical net returns. Taiwan individual-company financials are not connected.','追蹤相同指數不代表淨報酬相同；台灣個股財報尚未接入。')},
 {id:'ai-capex',date:null,period:'Ongoing research / 持續研究',market:'US',source:'SEC EDGAR',url:'https://www.sec.gov/search-filings/edgar-application-programming-interfaces',title:bi('AI investment: suppliers and cash generation','AI 投資：供應鏈與現金創造'),fact:bi('A research framework using company filings, not a newly reported news event.','以公司申報為基礎的研究框架，並非新發布的新聞事件。'),mechanism:bi('Research hypothesis: cloud capital spending can support chip and infrastructure demand. Orders, revenue recognition and cash collection occur at different times. Inspect company filings before asserting a causal link.','研究假設：雲端資本支出可能支持晶片及基礎設施需求；訂單、營收認列與收款時間不同。宣稱因果關係前須回查公司申報。'),question:bi('Does growth convert into cash? Compare revenue, gross margin, operating cash flow and capital spending across the chain.','成長是否轉為現金？沿供應鏈比較營收、毛利率、營業現金流及資本支出。'),symbols:['NVDA','AMD','MSFT','SMH','QQQM','IVV'],risk:bi('Cyclicality, customer concentration and export controls. ETF links are thematic, not verified current holdings.','景氣循環、客戶集中與出口限制。ETF 關聯是主題對應，不是已核實的當期持股。')},
 {
  id:'nasdaq-100-funds',date:null,period:'Issuer fund disclosures',market:'US',source:'Invesco',
  url:'https://www.invesco.com/us/en/financial-products/etfs.html',reviewed:'2026-12-05',
  title:bi('QQQM and QQQ: compare two Nasdaq-100 funds','QQQM 與 QQQ：比較兩檔 Nasdaq-100 基金'),
  fact:bi('Both funds track the Nasdaq-100 Index. Compare the fees in the issuer’s fund documents.','兩檔基金都追蹤 Nasdaq-100 指數。請依發行機構的基金文件比較費用。'),
  mechanism:bi('Both funds give investors exposure to the same index. Fund fees, trading spreads and liquidity can affect the cost of holding or trading them.','兩檔基金提供相同指數的曝險。基金費用、交易價差及流動性會影響持有或交易成本。'),
  question:bi('Compare the published expense ratios and check trading costs for the same order size.','比較公開的費用率，並按相同委託規模核對交易成本。'),
  risk:bi('The funds share concentration risk. Compare tracking over the same dates, currency and total-return basis.','兩檔基金有相近的集中風險。比較追蹤差異時請對齊日期、幣別與總報酬口徑。'),
  symbols:['QQQM','QQQ'],
 },
 ...coreEtfCases,
];
export const macroIndicators=[
 {id:'us-growth',market:'US',category:'growth',label:bi('Real GDP growth, SAAR','實質 GDP 成長率，季調年率'),value:1.5,unit:'%',period:'2026-Q2 · second estimate / 第二次估計',published:'2026-08-26',source:'BEA',url:'https://www.bea.gov/news/2026/gdp-second-estimate-and-corporate-profits-2nd-quarter-2026'},
 {id:'us-cpi',market:'US',category:'inflation',label:bi('CPI, year over year, NSA','CPI 年增率，未季調'),value:3.4,unit:'%',period:'2026-08',published:'2026-09-11',source:'BLS',url:researchCases[0].url},
 {id:'us-rate',market:'US',category:'rates',label:bi('Federal funds target range','聯邦基金目標利率區間'),value:'3.75–4.00',unit:'%',period:'2026-09-16',published:'2026-09-16',source:'Federal Reserve',url:researchCases[1].url},
 {id:'us-jobs',market:'US',category:'employment',label:bi('Unemployment rate, SA','失業率，季調'),value:4.1,unit:'%',period:'2026-08',published:'2026-09-04',source:'BLS',url:'https://www.bls.gov/news.release/archives/empsit_09042026.htm'},
 {id:'us-credit',market:'US',category:'credit',label:bi('Bank lending conditions (SLOOS)','銀行放貸條件調查（SLOOS）'),value:null,unit:'',period:null,published:null,source:'Federal Reserve',url:'https://www.federalreserve.gov/data/sloos.htm'},
 {id:'tw-cpi',market:'TW',category:'inflation',label:bi('Taiwan CPI, year over year','台灣 CPI 年增率'),value:2.04,unit:'%',period:'2026-08',published:'2026-09-08',source:'DGBAS',url:researchCases[2].url},
 ...[['tw-growth','TW','growth','Taiwan GDP','台灣 GDP','DGBAS','https://www.stat.gov.tw/'],['tw-jobs','TW','employment','Taiwan employment','台灣就業','DGBAS','https://www.stat.gov.tw/'],['tw-rates','TW','rates','Taiwan policy rates & credit','台灣政策利率與信用','CBC','https://www.cbc.gov.tw/'],['jp-macro','JP','rates','Japan policy & outlook','日本政策與展望','Bank of Japan','https://www.boj.or.jp/en/mopo/'],['eu-macro','EU','rates','Euro area policy & outlook','歐元區政策與展望','ECB','https://www.ecb.europa.eu/press/govcdec/mopo/html/index.en.html']].map(([id,market,category,en,zh,source,url])=>({id,market,category,label:bi(en,zh),source,url,value:null,unit:'',period:null,published:null}))
].map(x=>({...x,reviewed:REVIEWED,status:x.value===null?'source_only':'verified_snapshot'}));
export const calendar=[
 {id:'cpi-oct',title:bi('U.S. CPI release','美國 CPI 公布'),period:'2026-09',at:'2026-10-14T12:30:00Z',zone:'America/New_York',url:'https://www.bls.gov/schedule/news_release/cpi.htm',source:'BLS',caseId:'inflation'},
 {id:'cpi-nov',title:bi('U.S. CPI release','美國 CPI 公布'),period:'2026-10',at:'2026-11-10T13:30:00Z',zone:'America/New_York',url:'https://www.bls.gov/schedule/news_release/cpi.htm',source:'BLS',caseId:'inflation'},
 {id:'cpi-dec',title:bi('U.S. CPI release','美國 CPI 公布'),period:'2026-11',at:'2026-12-10T13:30:00Z',zone:'America/New_York',url:'https://www.bls.gov/schedule/news_release/cpi.htm',source:'BLS',caseId:'inflation'}
];
export const officialCalendars=[
 ['US · BLS','https://www.bls.gov/schedule/'],
 ['US · BEA','https://www.bea.gov/news/schedule'],
 ['US · FOMC','https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm'],
 ['JP · Cabinet Office','https://www.esri.cao.go.jp/en/sna/kouhyou/kouhyou_top.html'],
 ['JP · BOJ','https://www.boj.or.jp/en/about/calendar/'],
 ['KR · BOK','https://www.bok.or.kr/eng/stats/statsPublictSchdul/listCldr.do?menuNo=400359'],
 ['EU · ECB','https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html'],
 ['TW · DGBAS','https://www.stat.gov.tw/'],
 ['TW · CBC','https://www.cbc.gov.tw/'],
];
export const pathHref=(locale,id)=>`/${locale}/study/?case=${encodeURIComponent(id)}`;
