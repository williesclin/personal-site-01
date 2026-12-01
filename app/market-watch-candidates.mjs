import {aiCandidateCatalogue,aiResearchCategories,aiWatchReviewedOn} from './ai-research-candidates.mjs';

const sp500Source = 'https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-sp-500-etf-trust-spy';

export const marketWatchGroups = {
 ai: {
  title: ['AI Watch','AI 觀察清單'],
  description: ['Seven themes · Up to 50 unheld U.S. listings · Research priority rotates by theme.',
   '7 個主題 · 最多 50 檔未持有美股 · 依主題輪流排序。'],
  categories: aiResearchCategories,
  reviewedOn: aiWatchReviewedOn,
 },
 sp500: {
  title: ['S&P 500 Leaders','S&P 500 大型企業'],
  description: ['Selected large S&P 500 constituents across industries. See SPY for index weights.',
   '按產業精選 S&P 500 大型成分股。指數權重可查 SPY。'],
  categories: [
   {id:'tech',en:'Technology & online platforms',zh:'科技與網路平台'},
   {id:'finance',en:'Banks, payments & insurance',zh:'銀行、支付與保險'},
   {id:'consumption',en:'Consumer & retail',zh:'消費與零售'},
   {id:'health',en:'Health care',zh:'醫療'},
   {id:'industry',en:'Energy & industrials',zh:'能源與工業'},
  ],
  source: sp500Source,
  reviewedOn: '2026-11-30',
 },
 space: {
  title: ['Space Industry','太空產業'],
  description: ['U.S.-listed companies by business. Compare launch milestones, satellite deployment and contract revenue.',
   '依業務整理美國上市企業。可比較發射進度、衛星部署與合約收入。'],
  categories: [
   {id:'launch',en:'Launch & space systems',zh:'發射與太空系統'},
   {id:'satcom',en:'Satellite communications',zh:'衛星通訊'},
   {id:'imaging',en:'Earth observation',zh:'地球觀測'},
   {id:'infrastructure',en:'Lunar & space infrastructure',zh:'月球任務與太空基礎設施'},
  ],
  reviewedOn: '2026-11-30',
 },
};

function candidate(symbol,name,cik,category,thesis,check,risk,url) {
 const filings = 'https://www.sec.gov/edgar/browse/?CIK='+cik+'&owner=exclude';
 return {symbol,name,market:'US',category,thesis,check,risk,url:url??filings,filings};
}

export const sp500WatchCandidates = [
 candidate('MSFT','Microsoft',789019,'tech',
  ['Azure and enterprise software provide exposure to cloud and AI spending.','Azure 與企業軟體可用來觀察雲端與 AI 支出。'],
  ['Compare Azure growth, cloud margins and operating cash flow after data-center investment.','比較 Azure 成長、雲端毛利率與扣除資料中心投資後的現金流。'],
  ['Track whether AI infrastructure costs rise faster than related revenue.','留意 AI 基礎設施成本是否比相關營收成長更快。']),
 candidate('JPM','JPMorgan Chase',19617,'finance',
  ['Its lending and capital-markets businesses reflect different parts of the financial cycle.','放款與資本市場業務可反映金融景氣的不同面向。'],
  ['Watch net interest income, credit-card charge-offs and loan-loss reserves.','追蹤淨利息收入、信用卡呆帳率與貸款損失準備。'],
  ['Check deposit costs and credit losses as rates change.','利率變動時，檢視存款成本與信用損失。']),
 candidate('WMT','Walmart',104169,'consumption',
  ['Grocery and discount retail make Walmart a gauge of everyday U.S. spending.','雜貨與平價零售反映美國家庭的日常支出。'],
  ['Compare U.S. comparable sales, transaction counts and operating margin.','比較美國同店銷售、交易筆數和營業利益率。'],
  ['Track freight, wages and pressure from the grocery sales mix.','留意運費、薪資與雜貨銷售占比對利潤的壓力。']),
 candidate('LLY','Eli Lilly',59478,'health',
  ['Diabetes and weight-management medicines link sales to manufacturing capacity and coverage.','糖尿病與體重管理用藥的銷售，受產能和保險給付影響。'],
  ['Track prescription volume, realized prices and manufacturing expansion.','追蹤處方量、實際售價與產能擴張進度。'],
  ['Watch trial results, reimbursement and competition.','留意臨床結果、給付條件與競爭產品。']),
 candidate('XOM','ExxonMobil',34088,'industry',
  ['Oil and gas production and refining give exposure to both commodity prices and refining margins.','油氣生產與煉油業務同時受到原油價格和煉油利差影響。'],
  ['Compare production, refining margins and cash available after capital spending.','比較產量、煉油利差與扣除資本支出後的現金流。'],
  ['Review oil price sensitivity and the cost of major projects.','檢視油價敏感度與大型專案成本。']),
 candidate('AAPL','Apple',320193,'tech',
  ['Device upgrades and services provide two ways to track demand across Apple’s installed base.','裝置換機與服務收入可反映既有用戶的需求。'],
  ['Compare iPhone revenue, Services growth and total gross margin.','比較 iPhone 營收、服務成長與整體毛利率。'],
  ['Check purchase cycles, regional demand and App Store regulation.','留意換機週期、區域需求與 App Store 監管。']),
 candidate('NVDA','NVIDIA',1045810,'tech',
  ['Data-center accelerators and networking reflect AI infrastructure demand.','資料中心加速器與網路產品反映 AI 基礎設施需求。'],
  ['Track data-center sales, product transition costs and gross margin.','追蹤資料中心銷售、產品換代成本與毛利率。'],
  ['Review export restrictions and reliance on the largest buyers.','留意出口限制與大型客戶集中度。']),
 candidate('AMZN','Amazon',1018724,'tech',
  ['AWS and online retail give two distinct views of enterprise and consumer spending.','AWS 與網路零售分別反映企業支出和消費需求。'],
  ['Compare AWS growth and margin with retail margin and total capital spending.','比較 AWS 成長與利潤率、零售利潤率，以及整體資本支出。'],
  ['Watch whether data-center spending slows free cash flow growth.','留意資料中心支出是否拖慢自由現金流成長。']),
 candidate('GOOGL','Alphabet',1652044,'tech',
  ['Search advertising and Google Cloud expose different sides of AI commercialization.','搜尋廣告與 Google Cloud 提供兩個觀察 AI 商業化的角度。'],
  ['Compare search ad revenue, Cloud margins and capital spending.','比較搜尋廣告營收、雲端利潤率及資本支出。'],
  ['Track search competition and regulatory remedies.','留意搜尋競爭與監管要求的業務調整。']),
 candidate('V','Visa',1403161,'finance',
  ['Card payment volumes and cross-border spending help track household spending and travel.','刷卡交易額與跨境消費可反映家庭支出和旅遊需求。'],
  ['Track payment volume, cross-border volume and incentives paid to clients.','追蹤支付金額、跨境交易量與支付給客戶的獎勵。'],
  ['Watch regulatory changes to fees and competition from other payment networks.','留意費率監管與其他支付網路的競爭。']),
 candidate('BRK.B','Berkshire Hathaway',1067983,'finance',
  ['Insurance and operating businesses provide a view across several parts of the U.S. economy.','保險與旗下營運事業涵蓋美國經濟的多個面向。'],
  ['Track insurance underwriting profit, cash deployment and operating earnings by segment.','追蹤承保利益、現金用途與各部門營業收益。'],
  ['Review large insurance losses and capital allocation decisions.','檢視大型保險理賠與資本配置決策。']),
 candidate('COST','Costco',909832,'consumption',
  ['Membership fees and warehouse traffic let you track customer retention and spending.','會員費與賣場來客數可用來觀察顧客續約和消費。'],
  ['Compare membership renewal, traffic and comparable sales excluding fuel and currency effects.','比較續約率、來客數及排除油價與匯率後的同店銷售。'],
  ['Review the impact of wages and a weaker sales mix on warehouse margins.','檢視薪資和商品銷售組合對賣場利潤的影響。']),
 candidate('JNJ','Johnson & Johnson',200406,'health',
  ['Pharmaceuticals and medical devices give two sources of health-care growth.','藥品與醫療器材是兩項可分別追蹤的醫療業務。'],
  ['Compare drug sales after patent expirations, new products and medical device growth.','比較專利到期後的藥品銷售、新品貢獻與醫療器材成長。'],
  ['Watch drug approvals, generic competition and material legal costs.','留意藥品核准、學名藥競爭與重大訴訟成本。']),
 candidate('CVX','Chevron',93410,'industry',
  ['Its upstream and downstream businesses respond differently to oil prices.','上游開採和下游煉油對油價變化的反應不同。'],
  ['Track production, realized oil prices and capital spending against operating cash flow.','比較產量、實際油價與資本支出占營運現金流的比重。'],
  ['Monitor project cost and timing, and cash coverage of shareholder distributions.','留意專案成本、時程與現金流能否支應股東回饋。']),
 candidate('CAT','Caterpillar',18230,'industry',
  ['Equipment orders reflect construction and mining demand, while power systems capture energy projects.','設備訂單反映工程與礦業需求，動力系統則反映能源專案需求。'],
  ['Track dealer inventory, end-user sales and margins by business.','追蹤經銷商庫存、終端銷售及各事業部利潤率。'],
  ['Check if demand slows as dealer inventories build.','留意終端需求放緩時，經銷商庫存是否同步增加。']),
];

export const spaceWatchCandidates = [
 candidate('SPCX','SpaceX',1181412,'launch',
  ['Starlink connectivity and launch services provide two distinct sources of space revenue.','Starlink 連線服務和火箭發射是兩種可分開追蹤的收入來源。'],
  ['Compare Starlink subscribers and margins, launch cadence and capital spending.','比較 Starlink 用戶數與利潤率、火箭發射頻率及資本支出。'],
  ['Track launch delays, regulatory approvals and the cash cost of fleet expansion.','留意發射延誤、監管許可與擴充星座的現金支出。'],
  'https://ir.spacex.com/'),
 candidate('ASTS','AST SpaceMobile',1780312,'satcom',
  ['Its satellite network is designed to connect directly to standard mobile phones.','衛星網路以直接連接一般手機為目標。'],
  ['Track satellites commissioned, carrier service launches and contracted revenue.','追蹤啟用的衛星數、電信合作商開通服務的進度與合約收入。'],
  ['Watch spectrum approval, manufacturing delays and future funding needs.','留意頻譜許可、製造延誤與後續資金需求。']),
 candidate('PL','Planet Labs',1836833,'imaging',
  ['Recurring satellite imagery supports agriculture, mapping and government monitoring.','定期衛星影像可用於農業、地圖與政府監測。'],
  ['Track recurring revenue, customer renewals and next-generation satellite deployments.','追蹤經常性收入、客戶續約與新一代衛星部署。'],
  ['Review satellite replenishment costs and the timing of large contracts.','檢視衛星汰換成本與大型合約的認列時程。']),
 candidate('LUNR','Intuitive Machines',1844452,'infrastructure',
  ['Lunar payload delivery and communications services depend on mission milestones.','月球載荷運送與通訊服務仰賴各任務按里程碑推進。'],
  ['Track launch and landing milestones, funded NASA work and cash collection.','追蹤發射與登月里程碑、已獲預算的 NASA 專案與收款。'],
  ['Watch mission delays, performance obligations and customer concentration.','留意任務延後、履約條件與客戶集中度。']),
 candidate('RKLB','Rocket Lab',1819994,'launch',
  ['Rocket launches and spacecraft components offer two exposures to demand for space missions.','火箭發射與太空系統零組件分別反映任務需求。'],
  ['Track Electron mission cadence, Neutron milestones and space-systems backlog conversion.','追蹤 Electron 發射頻率、Neutron 研發里程碑與太空系統訂單轉營收進度。'],
  ['Review development costs, mission delays and available cash.','檢視開發成本、任務延誤與可用現金。']),
 candidate('IRDM','Iridium Communications',1418819,'satcom',
  ['Its satellite network supports recurring voice, data and IoT service subscriptions.','衛星網路提供語音、資料和物聯網定期訂閱服務。'],
  ['Track commercial subscriber growth, service revenue per user and network replacement costs.','追蹤商業用戶成長、每位用戶服務收入與衛星網路汰換成本。'],
  ['Review competition, contract renewals and future constellation investment.','留意競爭、合約續約與未來衛星星座投資。']),
 candidate('BKSY','BlackSky',1753539,'imaging',
  ['High-frequency imagery and analytics serve customers that need timely monitoring.','高頻率衛星影像和分析服務面向需要即時監測的客戶。'],
  ['Track new satellite capacity, funded government contracts and revenue recognized.','追蹤新衛星產能、已取得預算的政府合約與已認列收入。'],
  ['Check government customer concentration and satellite deployment risk.','檢視政府客戶集中度與衛星部署風險。']),
 candidate('RDW','Redwire',1819810,'infrastructure',
  ['Satellite components and mission hardware give exposure to space infrastructure and defense spending.','衛星零組件與任務設備可用來觀察太空基礎設施及國防支出需求。'],
  ['Track booked orders, cash collection and space and defense margins.','追蹤新訂單、收款及太空與國防業務毛利率。'],
  ['Review integration costs, financing and the timing of program milestones.','留意整合成本、融資需求與專案里程碑時點。']),
];


export const bundledMarketCatalogue = {
 schemaVersion:1,
 groups:marketWatchGroups,
 candidates:{ai:aiCandidateCatalogue,sp500:sp500WatchCandidates,space:spaceWatchCandidates}
};

const bilingual = value => Array.isArray(value)&&value.length===2&&value.every(text=>typeof text==='string'&&text.trim());
const https = value => typeof value==='string'&&/^https:\/\/[a-z0-9][a-z0-9.-]*(?:\/[^\s]*)?$/i.test(value);

export function validMarketCatalogue(catalogue) {
 return catalogue?.schemaVersion===1&&Object.keys(marketWatchGroups).every(key=>{
  const group=catalogue.groups?.[key],items=catalogue.candidates?.[key];
  if (!bilingual(group?.title)||!bilingual(group?.description)||!Array.isArray(group.categories)||!group.categories.length
   ||!Array.isArray(items)||!items.length||new Set(items.map(item=>item?.symbol)).size!==items.length) return false;
  const categories=new Set(group.categories.map(category=>category?.id));
  return (!group.source||https(group.source))&&group.categories.every(category=>typeof category?.id==='string'&&bilingual([category.en,category.zh]))
   && items.every(item=>item?.market==='US'&&typeof item.symbol==='string'&&/^[A-Z][A-Z0-9.-]{0,11}$/.test(item.symbol)
    &&typeof item.name==='string'&&categories.has(item.category)&&bilingual(item.thesis)&&bilingual(item.check)&&bilingual(item.risk)
    &&https(item.url)&&(!item.filings||https(item.filings)));
 });
}
