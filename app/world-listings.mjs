import {publicInstrumentProfiles} from './instrument-catalog.mjs';
import {localizedInstrumentProfile} from './asset-profile-copy.mjs';
import {instrumentSearchNames,searchTerms,searchText} from './site-search-keywords.mjs';
import {publicContentHref} from './public-language-coverage.mjs';

export const markets=['US','EU','JP','KR','TW'];
const currency={US:'USD',EU:'EUR',JP:'JPY',KR:'KRW',TW:'TWD'};
const languages=['en','zh-hant','ja','ko','es'];
export const translate=(locale,...values)=>values[languages.indexOf(locale)]??values[0];
const regions={
 US:['U.S.','美股','米国株','미국 주식','EE. UU.'],
 EU:['Europe','歐股','欧州株','유럽 주식','Europa'],
 JP:['Japan','日股','日本株','일본 주식','Japón'],
 KR:['South Korea','韓股','韓国株','한국 주식','Corea del Sur'],
 TW:['Taiwan','台股','台湾株','대만 주식','Taiwán']
};
export const marketName=(locale,market)=>translate(locale,...regions[market]);
const keywords={EU:'Europe European 歐洲 歐股 欧州 유럽 Europa',US:'USA US United States 美國 미국 米国 Estados Unidos',TW:'台灣 臺灣 台湾 Taiwan 대만',JP:'Japan 日本 일본 Japón',KR:'South Korea 韓國 韓国 한국 Corea'};
// Manually reviewed listing references. The venue belongs to the security, not the issuer.
const additions=[
 ["EU","ASML","Euronext Amsterdam","ASML Holding","艾司摩爾","ASML","ASML","ASML.AS NL0010273215 阿斯麥","https://investor.asml.com/share-information"],
 ["EU","MC","Euronext Paris","LVMH","路威酩軒","モエ ヘネシー・ルイ ヴィトン","루이비통 모에헤네시","MC.PA Louis Vuitton FR0000121014","https://live.euronext.com/en/products/equities/company-news/2026-04-01-lvmh-availability-2025-universal-registration-document"],
 ["EU","SU","Euronext Paris","Schneider Electric","施耐德電機","シュナイダーエレクトリック","슈나이더 일렉트릭","SU.PA FR0000121972","https://live.euronext.com/en/product/equities/FR0000121972-xpar"],
 ["EU","AIR","Euronext Paris","Airbus","空中巴士","エアバス","에어버스","AIR.PA NL0000235190","https://live.euronext.com/fr/product/equities/NL0000235190-XPAR"],
 ["EU","SAP","Frankfurt","SAP","思愛普","SAP","SAP","SAP.DE SAP.F DE0007164600","https://www.sap.com/investors/en/stock/basic-data.html"],
 ["EU","SIE","Frankfurt","Siemens","西門子","シーメンス","지멘스","SIE.DE SIE.F","https://www.siemens.com/de-de/company/investor-relations/share-bonds-rating/basic-data-key-share-figures/"],
 ["EU","RACE","Euronext Milan","Ferrari","法拉利","フェラーリ","페라리","RACE.MI NL0011585146","https://live.euronext.com/en/ipo-showcase/ferrari"],
 ["JP","6758","Tokyo","Sony Group","索尼集團","ソニーグループ","소니 그룹","6758.T 新力","https://www.sony.com/en/SonyInfo/IR/library/er/pdf/25q4_sony.pdf#page=1"],
 ["JP","6501","Tokyo","Hitachi","日立製作所","日立製作所","히타치","6501.T","https://www.hitachi.com/IR-e/faq/corporate/index.html"],
 ["JP","7974","Tokyo","Nintendo","任天堂","任天堂","닌텐도","7974.T","https://www.nintendo.co.jp/ir/en/qa/qa.html"],
 ["JP","7267","Tokyo","Honda Motor","本田汽車","本田技研工業","혼다자동차","7267.T Honda ホンダ","https://global.honda/en/investors/library/documents/main/0113/teaserItems3/016/linkList/06/link/Honda_Report_2026-en-all.pdf#page=55"],
 ["KR","005380","KRX","Hyundai Motor","現代汽車","現代自動車","현대자동차","005380.KS 현대차","https://www.hyundaimotorgroup.com/en/news/CONT0000000000160994"],
 ["KR","066570","KRX","LG Electronics","LG 電子","LGエレクトロニクス","LG전자","066570.KS 樂金電子","https://www.lg.com/global/newsroom/news/corporate/rovi-lg-electronics-enter-license-agreement/"],
 ["KR","035420","KRX","NAVER","NAVER","ネイバー","네이버","035420.KS","https://navercorp.com/investment/stock?page=25"]
];
// Annual issuer sales in billions of reporting currency, by fiscal end month.
// Rounded as disclosed. No market prices, estimates or entitlement changes.
const annual={
 "2317":["2025-12","TWD",8103.105,"https://www.honhai.com/en-us/investor-relations/financial-information/financial-hightlights?section=balance-sheet"],
 "2330":["2025-12","TWD",3809.05,"https://investor.tsmc.com/static/annualReports/2025/english/index.html"],
 "2382":["2025-12","TWD",2120,"https://www.quantatw.com/Quanta/ESG/ENG/Quanta_ESG_EN_2025.pdf#page=12"],
 "2454":["2025-12","TWD",595.966,"https://www.mediatek.com/hubfs/MediaTek%20Assets/Pdfs/Quarterly%20Earnings%20Release/2025/Quarterly%20Earnings%20Release-2025Q4/Presentation.pdf#page=3"],
 "3711":["2025-12","TWD",645.388,"https://www.sec.gov/Archives/edgar/data/1122411/000095010326001661/dp241159_6k.htm"],
 "6501":["2026-03","JPY",10586.7,"https://www.hitachi.com/content/dam/hitachi/global/en/press/files/2026/04/260427/2025_An.pdf#page=2"],
 "6758":["2026-03","JPY",12479.6,"https://www.sony.com/en/SonyInfo/IR/library/FY2025_20F_PDF.pdf#page=37"],
 "7203":["2026-03","JPY",50684.952,"https://global.toyota/pages/global_toyota/ir/financial-results/2026_4q_summary_en.pdf#page=25"],
 "7267":["2026-03","JPY",21796.6,"https://global.honda/en/investors/library/filings/auto_20260514532752/pdfFile.pdf#page=4"],
 "7974":["2026-03","JPY",2313.051,"https://www.nintendo.co.jp/ir/pdf/2026/260508e.pdf#page=7"],
 "NVDA":["2026-01","USD",215.9,"https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-fourth-quarter-and-fiscal-2026/"],
 "MSFT":["2026-06","USD",331.839,"https://www.microsoft.com/investor/reports/ar26/index.html"],
 "AMD":["2025-12","USD",34.6,"https://ir.amd.com/news-events/press-releases/detail/1276/amd-reports-fourth-quarter-and-full-year-2025-financial-results"],
 "ASML":["2025-12","EUR",32.6673,"https://ourbrand.asml.com/m/419103cb23dfeaa4/original/asml-2025-annual-report-financial-performance-section.pdf-0#page=6"],
 "MC":["2025-12","EUR",80.807,"https://www.lvmh.com/en/investors/key-figures"],
 "SU":["2025-12","EUR",40.152,"https://www.se.com/ww/en/assets/564/document/528238/accounts-fy-results-2025.pdf#page=4"],
 "AIR":["2025-12","EUR",73.42,"https://www.airbus.com/en/newsroom/press-releases/2026-02-airbus-reports-full-year-fy-2025-results"],
 "SAP":["2025-12","EUR",36.8,"https://www.sap.com/integrated-reports/2025/en/datahub/financial-data.html"],
 "SIE":["2026-09","EUR",83.4,"https://press.siemens.com/global/en/pressrelease/siemens-issues-invitation-2027-annual-shareholders-meeting"],
 "RACE":["2025-12","EUR",7.146,"https://www.sec.gov/Archives/edgar/data/1648416/000164841626000018/fnvfy2025results.htm"],
 "005930":["2025-12","KRW",333600,"https://news.samsung.com/global/samsung-electronics-announces-fourth-quarter-and-fy-2025-results"],
 "000660":["2025-12","KRW",97146.7,"https://news.skhynix.com/en/sk-hynix-announces-fy25-financial-results/"],
 "005380":["2025-12","KRW",186300,"https://www.hyundai.com/worldwide/en/newsroom/detail/hyundai-motor-announces-2025-annual-and-q4-business-results-0000001116"],
 "066570":["2025-12","KRW",89201,"https://www.lg.com/global/investor-relations/financial-information/"],
 "035420":["2025-12","KRW",12035,"https://navercorp.com/en/media/pressReleasesDetail?seq=10034311"]
};
const names={
 '0050':['Yuanta Taiwan 50 ETF','元大台灣50 ETF','元大台湾50 ETF','위안다 대만 50 ETF'],
 '006208':['Fubon Taiwan 50 ETF','富邦台50 ETF'],
 '2330':['TSMC','台積電','台湾積体電路製造','TSMC'],
 '2317':['Hon Hai Precision Industry','鴻海精密','鴻海精密工業','폭스콘'],
 '2382':['Quanta Computer','廣達電腦','クアンタ・コンピュータ','콴타컴퓨터'],
 '2454':['MediaTek','聯發科技','メディアテック','미디어텍'],
 '3711':['ASE Technology Holding','日月光投控','日月光投資控股','ASE 테크놀로지'],
 '7203':['Toyota Motor','豐田汽車','トヨタ自動車','도요타자동차'],
 '005930':['Samsung Electronics','三星電子','サムスン電子','삼성전자'],
 '000660':['SK hynix','SK 海力士','SKハイニックス','SK하이닉스']
};
const native=publicInstrumentProfiles.map(item=>{
 const market=item.market.split('-')[0],s=item.symbol;
 const local=languages.map((lng,i)=>localizedInstrumentProfile(lng,s)?.name||names[s]?.[i]||(i===1&&item.nameZh)||item.name);
 const venue=({TW:'TWSE',KR:'KRX',JP:'Tokyo'})[market]||(['ASML','NVDA','AMD','MSFT'].includes(s)?'Nasdaq':s==='TSM'?'NYSE':item.exchange);
 return {market,symbol:s,type:item.type,venue,names:local,source:s==='ASML'?additions[0][8]:item.issuerUrl,
  aliases:[item.name,item.nameZh,item.listingCode,item.aliases,instrumentSearchNames(s),market==='TW'?s+'.TW':''].join(' '),native:true};
});
const extra=additions.map(([market,symbol,venue,en,zh,ja,ko,aliases,source])=>({
 market,symbol,venue,type:'stock',names:[en,zh,ja,ko,en],aliases,source,native:false
}));
export const listings=[...native,...extra].map(item=>{
 const {market,symbol}=item;
 const sale=annual[symbol==='TSM'?'2330':symbol];
 const search=searchText([symbol,...item.names,item.aliases,item.venue,market,keywords[market],...regions[market]].join(' '));
 return {...item,key:market+'-'+symbol,currency:currency[market],search,
  sales:sale?{period:sale[0],currency:sale[1],amount:sale[2],source:sale[3]}:null};
});
export function listingRows({market='',query='',type='all'}={}){
 const q=searchText(query.trim());
 const terms=searchTerms(q);
 return listings.filter(x=>(!market||market===x.market)&&(type==='all'||type===x.type)&&
  (!q||x.search.includes(q)||terms.length>0&&terms.every(group=>group.some(value=>x.search.includes(value)))))
  .sort((a,b)=>Number(b.symbol.toLowerCase()===q)-Number(a.symbol.toLowerCase()===q));
}
export const listingName=(locale,item)=>translate(locale,...item.names);
export const assetLink=(locale,item)=>item.native?publicContentHref(locale,'/assets/'+item.symbol+'/'):null;
export const listingLink=(locale,item)=>'/'+locale+'/research/?market='+item.market+'&symbol='+encodeURIComponent(item.symbol)+'#instrument-directory';

export const marketDirectory=(locale,market='')=>'/'+locale+'/research/?type=stock'+(market?'&market='+market:'')+'#instrument-directory';
export const directoryTitle=locale=>translate(locale,'Stock directory','股票目錄','銘柄一覧','주식 목록','Directorio de acciones');
export const marketTerms={
 US:['美股','美國股市','美國股票','US stocks','U.S. stocks','米国株','미국 주식','acciones de EE. UU.'],
 EU:['歐股','歐洲','歐洲股票','歐洲股市','Europe','European stocks','EU stocks','欧州株','ヨーロッパ株','유럽 주식','유럽 증시','Europa','acciones europeas','acciones de Europa'],
 JP:['日股','日本股票','日本股市','Japan','Japanese stocks','日本株','일본 주식','Japón','acciones japonesas'],
 KR:['韓股','韓國股票','韓國股市','Korea','Korean stocks','韓国株','한국 주식','국내 주식','Corea del Sur','acciones coreanas'],
 TW:['台股','臺股','台灣股票','台灣股市','Taiwan','Taiwan stocks','台湾株','대만 주식','Taiwán','acciones de Taiwán']
};
export function regionMatch(q){
 const cleaned=searchText(q).replace(/[.\s]/g,'');
 return markets.find(m=>[...marketTerms[m],...regions[m],m].some(term=>searchText(term).replace(/[.\s]/g,'')===cleaned));
}
