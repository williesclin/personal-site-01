import {AI_COMPANIES} from './ai-universe.mjs';

export const aiWatchLimit = 50;
export const aiWatchReviewedOn = '2026-11-30';

export const aiResearchCategories = [
 {id:'compute',en:'Compute & memory',zh:'運算與記憶體'},
 {id:'chipmaking',en:'Chipmaking & design',zh:'製程與設計'},
 {id:'infrastructure',en:'Networking, power & cooling',zh:'網路、電力與散熱'},
 {id:'software',en:'Enterprise software & data',zh:'企業軟體與資料'},
 {id:'cloud',en:'Cloud & AI platforms',zh:'雲端與 AI 平台'},
 {id:'security',en:'Cybersecurity',zh:'資安'},
 {id:'automation',en:'Robotics & automation',zh:'機器人與自動化'}
];

const sourceNotes = [
 {symbol:'AMD',name:'Advanced Micro Devices',category:'compute',date:'2026-11-03',
  url:'https://ir.amd.com/news-events/press-releases/detail/1303/amd-reports-third-quarter-2026-financial-results',
  thesis:['AMD reported record Instinct GPU and EPYC CPU sales in its data-center segment.','AMD 申報資料中心部門的 Instinct GPU 與 EPYC CPU 銷售均創新高。'],
  check:['Track data-center revenue and margins together. Check whether new accelerator deployments broaden the customer base.','同看資料中心營收與利潤率，確認新一代加速器的部署能否擴大客戶基礎。'],
  risk:['Review competition, delivery execution and customer concentration.','檢查競爭、交付進度與客戶集中度。']},
 {symbol:'MU',name:'Micron Technology',category:'compute',date:'2026-09-30',
  url:'https://investors.micron.com/news/press-release/2026/Micron-Technology-Inc--Reports-Record-Fiscal-Fourth-Quarter-and-Full-Year-2026-Results/default.aspx',
  thesis:['Micron linked its fiscal 2026 year-end performance to AI-driven memory demand.','美光在 2026 財年年報新聞稿指出，AI 帶動記憶體需求。'],
  check:['Track memory pricing, gross margin and cash flow after capital expenditure. Check any new HBM disclosures.','追蹤記憶體價格、毛利率與扣除資本支出後的現金流，並留意 HBM 新披露。'],
  risk:['Test how a reversal in memory pricing or higher capacity spending would affect margins.','檢視記憶體價格反轉或擴產支出增加時，毛利率可能如何變化。']},
 {symbol:'AMAT',name:'Applied Materials',category:'chipmaking',date:'2026-11-12',
  url:'https://investor.appliedmaterials.com/news-releases/news-release-details/applied-materials-announces-fourth-quarter-and-fiscal-year-2026',
  thesis:['Applied Materials described advanced packaging and transistor development partnerships at its EPIC Center.','應材公告 EPIC Center 的先進封裝與電晶體技術合作。'],
  check:['Compare semiconductor-systems growth with gross margin and customer capital-spending plans.','對照半導體設備業務成長、毛利率與客戶資本支出計畫。'],
  risk:['Consider export restrictions and the timing of equipment orders.','留意出口限制及設備訂單時點。']},
 {symbol:'SNPS',name:'Synopsys',category:'chipmaking',date:'2026-08-26',
  url:'https://investor.synopsys.com/news/news-details/2026/Synopsys-Posts-Financial-Results-for-Third-Quarter-Fiscal-Year-2026/',
  thesis:['Synopsys reported strength in design automation and a return to year-over-year growth in design IP.','新思科技財報指出設計自動化表現強勁，設計 IP 恢復年增。'],
  check:['Separate design automation and IP performance from the effect of the Ansys acquisition.','分開檢視設計自動化、IP 業務，以及併入 Ansys 對數字的影響。'],
  risk:['Track integration costs and whether margins and cash conversion meet expectations.','追蹤整合成本，以及利潤率和現金轉換率是否符合預期。']},
 {symbol:'ANET',name:'Arista Networks',category:'infrastructure',date:'2026-11-03',
  url:'https://www.arista.com/en/company/news/press-release/25025-pr-20261103',
  thesis:['Arista disclosed rack-scale architectures for AI networking based on open standards.','Arista 公告以開放標準為基礎的機櫃級 AI 網路架構。'],
  check:['Track AI Ethernet deployments, customer concentration and changes in gross margin.','追蹤 AI 乙太網路部署、主要客戶集中度及毛利率變化。'],
  risk:['Check whether large customer orders or competitive pricing could make growth uneven.','檢查大客戶下單節奏與價格競爭是否使成長波動。']},
 {symbol:'VRT',name:'Vertiv',category:'infrastructure',date:'2026-10-28',
  url:'https://www.sec.gov/Archives/edgar/data/1674101/000162828026067707/q32026exhibit991vrt10282026.htm',
  thesis:['Vertiv supplies data-center power and cooling and reported strong organic order growth in Q3 2026.','Vertiv 提供資料中心供電與散熱設備，2026 年第三季公布有機訂單成長。'],
  check:['Check whether orders convert into sales, operating margins and cash flow.','追蹤訂單是否轉成營收、營業利潤及現金流。'],
  risk:['Review installation timing, supplier capacity and data-center project delays.','留意安裝進度、供應產能及資料中心專案延後。']},
 {symbol:'CRWD',name:'CrowdStrike',category:'security',date:'2026-08-26',
  url:'https://www.sec.gov/Archives/edgar/data/1535527/000153552726000029/crwd-20260826xex991.htm',
  thesis:['CrowdStrike disclosed Falcon Flex recurring revenue and cash flow, providing metrics for studying the security platform.','CrowdStrike 披露 Falcon Flex 相關經常性收入及現金流，可用於研究資安平台的採用情況。'],
  check:['Review net new recurring revenue, free cash flow and share-based compensation together.','並看新增經常性收入、自由現金流與股票薪酬。'],
  risk:['Review renewal pricing, competition and reliance on new module adoption.','檢查續約價格、競爭及成長對新模組採用的依賴。']}
];

const smh = 'https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/';
const aiq = 'https://www.globalxetfs.com/funds/aiq';
const dtcr = 'https://www.globalxetfs.com/funds/dtcr/';
const botz = 'https://www.globalxetfs.com/funds/botz/';
const wcbr = 'https://www.wisdomtree.com/us/products/megatrends/wcbr';

const externalListings = [
 ['TSM','Taiwan Semiconductor Manufacturing','Foundry and advanced packaging','晶圓代工與先進封裝',smh],
 ['ASML','ASML Holding','Lithography equipment','微影設備',smh],
 ['ARM','Arm Holdings','Processor IP for data centers and edge devices','資料中心與邊緣裝置的處理器 IP','https://www.arm.com/markets/artificial-intelligence'],
 ['TXN','Texas Instruments','Analog and embedded devices','類比與嵌入式晶片',smh],
 ['NXPI','NXP Semiconductors','Edge and embedded processing','邊緣與嵌入式處理',smh],
 ['STM','STMicroelectronics','Embedded processors and power devices','嵌入式處理器與功率元件',smh],
 ['APLD','Applied Digital','High-performance computing data centers','高效能運算資料中心',dtcr],
 ['GDS','GDS Holdings','Data-center capacity','資料中心容量',dtcr],
 ['VNET','VNET Group','Data-center capacity','資料中心容量','https://assets.globalxetfs.com/funds/documents/dtcr/Fact-Sheet_DTCR.pdf'],
 ['AMT','American Tower','Tower infrastructure and data-center exposure','通訊塔與資料中心業務',dtcr],
 ['CRWV','CoreWeave','GPU cloud infrastructure','GPU 雲端基礎設施','https://investors.coreweave.com/financials/quarterly-results/'],
 ['NBIS','Nebius Group','AI cloud infrastructure','AI 雲端基礎設施','https://nebius.com/newsroom/nebius-reports-third-quarter-2026-financial-results'],
 ['SAP','SAP','Enterprise software and embedded AI','企業軟體與內嵌 AI',aiq],
 ['OKTA','Okta','Identity and access management','身分驗證與存取管理',wcbr],
 ['RBRK','Rubrik','Data protection and cyber recovery','資料保護與資安復原','https://ir.rubrik.com/'],
 ['S','SentinelOne','Endpoint and cloud security','端點與雲端資安',wcbr],
 ['NET','Cloudflare','Network security and edge computing','網路資安與邊緣運算','https://www.cloudflare.com/developer-platform/products/workers-ai/'],
 ['ISRG','Intuitive Surgical','Surgical robotics','手術機器人',botz],
 ['CGNX','Cognex','Industrial machine vision','工業機器視覺',botz],
 ['AUR','Aurora Innovation','Autonomous trucking','自動駕駛卡車',botz],
 ['SYM','Symbotic','Warehouse robotics and automation','倉儲機器人與自動化',botz],
 ['TSLA','Tesla','Autonomous systems and robotics development','自動駕駛與機器人開發',aiq]
];

const researchOrder = {
 compute:['AMD','MU','TSM','NVDA','AVGO','ARM','MRVL','QCOM','INTC','MPWR','ADI','NXPI','ON','TXN','STM','MCHP'],
 chipmaking:['ASML','AMAT','SNPS','LRCX','CDNS','KLAC','TER'],
 infrastructure:['ANET','VRT','ETN','DELL','HPE','EQIX','SMCI','CSCO','DLR','APLD','NTAP','P','GDS','VNET','AMT'],
 software:['SNOW','PLTR','NOW','CRM','SAP','MDB','ADBE','ADSK','PTC','AI','SOUN'],
 cloud:['GOOGL','ORCL','MSFT','AMZN','CRWV','NBIS','META','IBM'],
 security:['CRWD','PANW','ZS','FTNT','DDOG','NET','RBRK','OKTA','S'],
 automation:['SYM','CGNX','ISRG','PATH','TSLA','AUR']
};

const categoryQuestions = {
 compute:{check:['Track sales mix and margins for AI-related products.','追蹤 AI 相關產品的營收結構與毛利率。'],risk:['Review supply constraints and customer concentration.','檢查供應限制與客戶集中度。']},
 chipmaking:{check:['Track equipment orders or design-tool adoption and margins.','追蹤設備訂單或設計工具採用，以及利潤率。'],risk:['Review semiconductor capital spending and export restrictions.','留意半導體資本支出與出口限制。']},
 infrastructure:{check:['Track capacity, bookings and cash conversion.','追蹤容量、接單與現金轉換。'],risk:['Review installation schedules, power availability and financing.','檢查安裝時程、供電及融資。']},
 software:{check:['Check paid adoption and recurring revenue.','核對付費採用與經常性收入。'],risk:['Review renewal pricing and AI delivery costs.','留意續約價格及 AI 交付成本。']},
 cloud:{check:['Track cloud demand, capital spending and capacity utilization.','追蹤雲端需求、資本支出與容量利用率。'],risk:['Review cash conversion and the reliance on large customers.','檢查現金轉換與對大客戶的依賴。']},
 security:{check:['Track recurring revenue, renewal and cash flow.','追蹤經常性收入、續約率與現金流。'],risk:['Review competition and uptake of new services.','檢查競爭與新服務採用。']},
 automation:{check:['Track installations, customer adoption and unit economics.','追蹤實際部署、客戶採用與單位經濟效益。'],risk:['Review rollout costs, delays and commercial adoption.','留意導入成本、延期與商業採用進度。']}
};

const secSearch = identifier => 'https://www.sec.gov/edgar/browse/?CIK='+identifier+'&owner=exclude';
const identities = new Map([
 ...AI_COMPANIES.map(row=>[row.symbol,{symbol:row.symbol,name:row.name,thesis:[row.aiRole.en,row.aiRole['zh-hant']],url:secSearch(row.cik),profile:true}]),
 ...externalListings.map(([symbol,name,en,zh,url])=>[symbol,{symbol,name,thesis:[en,zh],url,filings:secSearch(symbol)}])
]);
const editorialNotes = new Map(sourceNotes.map(row=>[row.symbol,row]));
const positionsByTheme = Object.entries(researchOrder);
const issuerFor = new Map([['US:GOOG','US:GOOGL'],['TW:2330','US:TSM'],['US:2330','US:TSM']]);

export const aiResearchSymbols = () => [...new Set(positionsByTheme.flatMap(([,symbols])=>symbols))];

export const aiCandidateCatalogue = positionsByTheme.flatMap(([category,symbols])=>symbols.map(symbol=>({
 ...identities.get(symbol),...categoryQuestions[category],...editorialNotes.get(symbol),market:'US',category
})));

export function unheldAiCandidates(positions, catalogue = aiCandidateCatalogue) {
 const held = new Set(positions.filter(row=>Number(row.quantity ?? 1)>0).map(row=>{
  const key = row.market+':'+row.symbol;
  return issuerFor.get(key)??key;
 }));
 const byTheme = new Map();
 for (const candidate of catalogue) {
  if (held.has('US:'+candidate.symbol)) continue;
  if (!byTheme.has(candidate.category)) byTheme.set(candidate.category,[]);
  byTheme.get(candidate.category).push(candidate);
 }
 const available = [...byTheme.values()];
 const ranked = [];
 for (let index=0;ranked.length<aiWatchLimit;index++) {
  const layer=available.map(group=>group[index]).filter(Boolean);
  if (!layer.length) break;
  for (const candidate of layer) {
   if (ranked.length===aiWatchLimit) break;
   ranked.push({...candidate,rank:ranked.length+1});
  }
 }
 return ranked;
}
