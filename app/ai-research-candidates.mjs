export const aiResearchCategories = [
 {id:'compute',en:'Compute & memory',zh:'運算與記憶體'},
 {id:'chipmaking',en:'Chipmaking & design',zh:'製程與設計'},
 {id:'infrastructure',en:'Networking, power & cooling',zh:'網路、電力與散熱'},
 {id:'security',en:'Cybersecurity',zh:'資安'}
];

const candidates = [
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

export function unheldAiCandidates(positions) {
 const directHoldings = new Set(positions.filter(row=>row.market==='US').map(row=>row.symbol));
 return candidates.filter(row=>!directHoldings.has(row.symbol)).map(row=>({...row,market:'US'}));
}
