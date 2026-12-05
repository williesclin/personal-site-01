import {AI_COMPANIES,AI_SECTORS} from './ai-universe.mjs';
import {ETFS} from './etf-catalog.mjs';
// Public identity metadata only. Financial facts and member records stay behind the API.
const aliases={NVDA:'輝達 英偉達',MSFT:'微軟',AMD:'超微',INTC:'英特爾',AVGO:'博通',MU:'美光',AMZN:'亞馬遜',GOOGL:'谷歌 Google',META:'臉書 Facebook',ORCL:'甲骨文',ADBE:'奧多比',ADI:'亞德諾 亚德诺',SMCI:'美超微',IVV:'標普500 S&P500 大盤',ITOT:'美國全市場',IXUS:'國際股票 海外 非美', '0050':'元大 台灣50 元大台灣50 元大臺灣50 台灣五十 臺灣50 Taiwan', '006208':'富邦 台50 富邦台50 富邦台灣50 富邦臺灣50 Taiwan',EWJ:'日本 Japan',EZU:'歐元區 Europe',IAU:'黃金 gold',QQQM:'納斯達克 Nasdaq 納斯達克100 Nasdaq-100',SMH:'半導體 semiconductor',CIBR:'資安 cybersecurity',SGOV:'短債 國庫券',BND:'債券 bonds',VTI:'美國全市場'};
export const instruments=[...AI_COMPANIES.map(c=>({symbol:c.symbol,name:c.name,type:'stock',sector:c.sector,summary:c.aiRole,market:'US-listed',aliases:aliases[c.symbol]||'',preview:c.symbol==='NVDA'})),...ETFS.map(f=>({symbol:f.symbol,name:f.name,type:'etf',sector:'funds',summary:f.scope,market:f.market,aliases:aliases[f.symbol]||'',preview:f.symbol==='IVV'}))];
const tsmcProfile={type:'stock',sector:'chips',name:'Taiwan Semiconductor Manufacturing Company',aliases:'TSMC 台積電 臺積電 2330 TSM',issuerUrl:'https://investor.tsmc.com/english/financial-calendar',issuerUrlZh:'https://investor.tsmc.com/chinese/financial-calendar',newsOnly:true};
const additionalStocks = [
 ['ASML', 'ASML Holding', 'US-listed', 'equipment', '艾司摩爾 微影 曝光', 'Lithography equipment and installed-base services.', '微影設備及已裝機服務。', 'https://www.asml.com/en/investors'],
 ['WDAY', 'Workday', 'US-listed', 'software', '人資 財務 企業軟體', 'Cloud applications for human resources and finance.', '人力資源與財務雲端軟體。', 'https://investor.workday.com/'],
 ['2317', 'Hon Hai Precision Industry', 'TW-listed', 'infrastructure', '鴻海 鸿海 Foxconn 富士康', 'Electronics manufacturing and system integration.', '電子製造與系統整合。', 'https://www.honhai.com/en-us/investor-relations/'],
 ['2382', 'Quanta Computer', 'TW-listed', 'infrastructure', '廣達 广达', 'Notebook and server design and manufacturing.', '筆記型電腦與伺服器的設計及製造。', 'https://www.quantatw.com/quanta/english/investment/financials_qr3.aspx'],
 ['2454', 'MediaTek', 'TW-listed', 'chips', '聯發科 联发科', 'Chip designs for mobile devices and connected products.', '行動裝置及連網產品晶片設計。', 'https://www.mediatek.com/investor-relations'],
 ['3711', 'ASE Technology Holding', 'TW-listed', 'equipment', '日月光 日月光投控 ASE', 'Semiconductor assembly, testing and electronics manufacturing.', '半導體封裝、測試及電子製造服務。', 'https://www.sec.gov/edgar/browse/?CIK=1122411'],
].map(([symbol,name,market,sector,aliases,en,zh,issuerUrl]) => ({
 symbol, name, market, sector, aliases, issuerUrl, type:'stock', newsOnly:true, summary:{en,'zh-hant':zh},
}));
const newsProfiles=[
 {...tsmcProfile,symbol:'2330',market:'TW-listed',summary:{en:'TSMC ordinary shares, listed in Taiwan and traded in TWD.', 'zh-hant':'台積電在台灣上市的普通股，以新台幣交易。'}},
 {...tsmcProfile,symbol:'TSM',market:'US-listed',summary:{en:'The U.S.-listed American depositary shares of TSMC, traded in USD.', 'zh-hant':'台積電在美國上市的存託股份，以美元交易。'}},
 ...additionalStocks,
 {symbol:'QQQ',name:'Invesco QQQ',type:'etf',sector:'funds',market:'US-listed',aliases:'Nasdaq 100 納斯達克 ETF',issuerUrl:'https://www.invesco.com/qqq-etf/en/home.html',benchmark:'Nasdaq-100 Index',newsOnly:true,summary:{en:'A U.S.-listed ETF that tracks the Nasdaq-100 Index.', 'zh-hant':'在美國上市、追蹤 Nasdaq-100 指數的 ETF。'}}
];
export const publicInstruments=[...instruments,...newsProfiles];
// These listings have public announcements and calendar coverage only.
const calendarProfiles=[
 {
  symbol:'7203',name:'Toyota Motor Corporation',nameZh:'豐田汽車',type:'stock',sector:'',
  market:'JP-listed',exchange:'TSE',listingCode:'7203.T',aliases:'Toyota 豐田 豊田 トヨタ 日本 日股',
  issuerUrl:'https://global.toyota/en/ir/stock/outline/',
  summary:{en:'Toyota Motor ordinary shares listed on the Tokyo Stock Exchange and traded in Japanese yen.','zh-hant':'豐田汽車在東京證券交易所上市的普通股，以日圓交易。'},
 },
 {
  symbol:'005930',name:'Samsung Electronics',nameZh:'三星電子',type:'stock',sector:'',
  market:'KR-listed',exchange:'KRX',listingCode:'005930.KS',aliases:'Samsung 三星 三星電子 삼성전자 韓國 韓股',
  issuerUrl:'https://www.samsung.com/global/ir/stock-information/listing-Info/',
  summary:{en:'Samsung Electronics common shares listed on the Korea Exchange and traded in Korean won.','zh-hant':'三星電子在韓國交易所上市的普通股，以韓元交易。'},
 },
 {
  symbol:'000660',name:'SK hynix',nameZh:'SK 海力士',type:'stock',sector:'',
  market:'KR-listed',exchange:'KRX',listingCode:'000660.KS',aliases:'SK hynix 海力士 SK하이닉스 韓國 韓股',
  issuerUrl:'https://www.skhynix.com/ir/UI-FR-IR03/',
  summary:{en:'SK hynix common shares listed on the Korea Exchange and traded in Korean won.','zh-hant':'SK 海力士在韓國交易所上市的普通股，以韓元交易。'},
 },
].map(profile=>({...profile,newsOnly:true,calendarPilot:true}));
export const publicInstrumentProfiles=[...publicInstruments,...calendarProfiles];
export const instrumentPaths=publicInstrumentProfiles.map(x=>'assets/'+x.symbol);
export const findInstrument=symbol=>publicInstruments.find(x=>x.symbol===symbol);
export const findPublicInstrument=symbol=>publicInstrumentProfiles.find(x=>x.symbol===symbol);
export const instrumentHref=(locale,symbol)=>`/${locale}/assets/${symbol}/`;
export const coverageTopics=[
 {id:'macro',en:'Market calendar & economic indicators',zh:'市場行事曆與總經指標',keywords:'macro calendar holiday dividend inflation CPI GDP rates 日曆 行事曆 休市 配息 總經 通膨 利率 景氣 個經',enText:'The calendar covers selected official releases, exchange holidays and issuer notices for the U.S., Japan, Korea and Taiwan. The calendar shows each source’s coverage. Member instrument filters cover U.S. and Taiwan listings.',zhText:'涵蓋美股、日股、韓股與台股的部分官方發布、交易所休市及發行機構公告。日曆會標示各來源的收錄範圍，會員標的篩選支援美股與台股。'},
 {id:'fx-gold',en:'Gold & currencies',zh:'黃金與外匯',keywords:'gold XAU USD JPY EUR dollar yen euro 黃金 美元 美金 日圓 日元 歐元 匯率',enText:'Five currency pairs use Federal Reserve reference observations, with ECB history separately labelled. Licensed gold prices are not connected.',zhText:'五組匯率採聯準會參考觀測，ECB 歷史另外標示；黃金授權行情尚未接入。'},
 {id:'digital',en:'Crypto & stablecoins',zh:'加密資產與穩定幣',keywords:'crypto bitcoin ethereum BTC ETH USDT USDC stablecoin 比特幣 以太幣 虛擬幣 加密貨幣 穩定幣',enText:'BTC/ETH network research and USDC/USDT reserve/redemption sources are linked. Prices, on-chain values and depeg monitoring are not connected.',zhText:'已有 BTC／ETH 網路研究與 USDC／USDT 儲備、贖回來源；行情、鏈上數值及脫鉤監測尚未接入。'},
 {id:'attention',en:'News coverage & social attention',zh:'新聞覆蓋與社群聲量',keywords:'news sentiment volume social 新聞 情緒 聲量 輿情',enText:'SEC filing observations and scheduled BLS/Federal Reserve official-release feeds are available. Broad media, social interactions and sentiment are separate missing datasets.',zhText:'已有 SEC 申報觀測與定期更新的 BLS／聯準會官方發布；廣泛媒體、社群互動與情緒屬不同的待補資料。'},
 {id:'models',en:'Models & portfolio evaluation',zh:'模型與投資組合評估',keywords:'alpha beta model benchmark beat market strategy 模型 打贏大盤 策略 超額報酬',enText:'Annual financial comparisons are available. Validated rankings, out-of-sample returns and portfolio risk models are not released.',zhText:'已有年度財務比較；已驗證排名、樣本外報酬與投資組合風險模型尚未發布。'},
 {id:'global-lottery',en:'Taiwan & U.S. lottery results',zh:'台灣與美國樂透',keywords:'lottery Powerball Mega Millions 台灣樂透 美國樂透 大樂透 威力彩 今彩539 開獎 中獎號碼',enText:'Three Taiwan games include official draw history and member analysis. Powerball and Mega Millions winning-number history is now available from a validated U.S. government open-data snapshot; U.S. prediction tools are not released.',zhText:'台灣三彩種提供正式開獎歷史與會員分析；Powerball 與 Mega Millions 已提供經驗證的美國政府開放資料中獎號碼歷史，美國彩券預測工具尚未發布。'}
];
export {AI_SECTORS};
