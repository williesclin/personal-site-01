const date = '2026-12-04';
const edition = {status:'published', published:date, updated:date, author:'QuantPath Labs', market:'US-listed'};

export const dailyUsArticles = [
 {
  ...edition,
  id:'nvda-fy27-q3-extra-week-and-margins',
  disclosed:'2026-11-17',
  category:'event-analysis',
  symbols:['NVDA'],
  sources:[
   {label:'NVIDIA FY27 Q3 results and fourth-quarter outlook', labelZh:'輝達 2027 財年第三季財報與第四季展望', url:'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2027/'},
   {label:'SEC Form 8-K · Supplemental financial information', labelZh:'SEC 8-K · 輝達補充財務資料', url:'https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/supplementalfinancialinfor.htm'},
  ],
  en:{
   title:'NVIDIA FY27 Q3 earnings and the extra week in its fourth-quarter outlook',
   summary:'NVIDIA reported $115.8 billion in revenue. An extra week in Q4, lower gross margin guidance and customer concentration affect how to read the $130 billion revenue outlook.',
   image:'/images/news/20261204-nvda-quarter.webp',
   imageAlt:'NVIDIA revenues of 57.0, 96.2 and 115.8 billion U.S. dollars for Q3 FY26, Q2 FY27 and Q3 FY27. Q4 FY27 management guidance is 130.0 billion plus or minus 3 percent, with one additional week in the quarter.',
   sections:[
    ['Data Center accounted for about 93% of sales','NVIDIA announced fiscal third-quarter results on November 17 for the period ended October 25, 2026. Revenue rose 20% from the prior quarter to $115.8 billion. Data Center sales rose 21% from the prior quarter to $107.6 billion, about 93% of total revenue using the reported rounded figures. GAAP gross margin was 74.8%, compared with 75.0% in the prior quarter. Unusually strong data center sales and a small sequential decline in gross margin can occur in the same quarter.'],
    ['Compare the length and margins of the two quarters','The $130.0 billion fourth-quarter revenue midpoint is roughly 12.3% above Q3 using the rounded figures. Management said Q4 includes an extra week and its outlook assumes no Data Center compute revenue from China. The GAAP gross margin range is 71.0% to 72.0%, 2.8 to 3.8 percentage points below the quarter just reported. Compare the reporting period lengths and calculate revenue per week alongside the headline growth rate. Review the operating-expense outlook before using revenue growth to estimate earnings growth.'],
    ['Track direct customers and the next quarter’s margin','In its supplemental filing, NVIDIA reported that three direct customers represented 14%, 11% and 11% of Q3 revenue. A direct buyer may purchase on behalf of downstream users, so the filing also describes how the company defines direct and indirect customers. The next earnings release can show whether growth remained concentrated, whether gross margin landed inside the guided range and how much of the sales change persisted after adjusting for quarter length.'],
   ],
  },
  'zh-hant':{
   title:'輝達第四季多一週，營收成長怎麼和第三季相比？',
   summary:'輝達第三季營收達 1,158 億美元。讀第四季 1,300 億美元營收展望時，要核對多出的一週、較低的毛利率展望及客戶集中度。',
   image:'/images/news/20261204-nvda-quarter.webp',
   imageAlt:'輝達 2026 財年第三季、2027 財年第二季與第三季營收分別為 570、962 與 1,158 億美元。公司預估下一季營收 1,300 億美元，上下浮動 3%，且該季多一週。',
   sections:[
    ['資料中心占營收約 93%','輝達於 11 月 17 日公布截至 2026 年 10 月 25 日的第三季財報。總營收季增 20% 至 1,158 億美元，資料中心營收季增 21% 至 1,076 億美元。用公告的四捨五入數字計算，資料中心約占總營收 93%。GAAP 毛利率從上季 75.0% 降至 74.8%，資料中心營收大幅增加的同時，公司整體毛利率仍略為下降。'],
    ['第四季要對齊週數與毛利率','第四季營收財測中值為 1,300 億美元，較第三季約增 12.3%。公司指出第四季多一週，財測也未計入中國的資料中心運算營收。第四季 GAAP 毛利率預估落在 71.0% 至 72.0%，比第三季低 2.8 至 3.8 個百分點。比較季增率時可同步計算平均每週營收，再對照毛利率與營業費用展望，評估營收成長可轉成多少獲利。'],
    ['追蹤直接客戶與下一季毛利率','輝達在補充財務資料揭露，第三季三家直接客戶各占總營收 14%、11% 及 11%。直接客戶可能替下游客戶採購，因此可以先對照文件中的直接與間接客戶定義。下一次財報可核對集中度是否變化、毛利率是否落在財測範圍，以及對齊週數後營收增加多少。'],
   ],
  },
 },
 {
  ...edition,
  id:'us-october-cpi-and-missing-annual-comparison-2026',
  disclosed:'2026-11-10',
  category:'macro-analysis',
  symbols:[],
  sources:[
   {label:'BLS October 2026 CPI release · Table A and missing annual comparison', labelZh:'美國勞工統計局 2026 年 10 月 CPI · 表 A 與年增率缺漏', url:'https://www.bls.gov/news.release/archives/cpi_11102026.htm'},
   {label:'BLS CPI methodology questions and answers', labelZh:'美國勞工統計局 CPI 方法問答', url:'https://www.bls.gov/cpi/questions-and-answers.htm'},
   {label:'BLS CPI release schedule · November report', labelZh:'美國勞工統計局 CPI 發布時程 · 11 月報告', url:'https://www.bls.gov/schedule/news_release/cpi.htm'},
  ],
  en:{
   title:'Why October U.S. CPI has a monthly number and a blank year-over-year reading',
   summary:'U.S. CPI rose 0.4% in October after a 0.6% gain in September. BLS could not calculate October’s 12-month change for most series because the prior-year baseline was unavailable.',
   image:'/images/news/20261204-us-cpi.webp',
   imageAlt:'Seasonally adjusted U.S. CPI monthly changes for August, September and October 2026. All items rose 0.4, 0.6 and 0.4 percent. All items excluding food and energy rose 0.3 percent each month. The October headline year-over-year change was unavailable.',
   sections:[
    ['Headline inflation slowed from September','The U.S. Bureau of Labor Statistics reported a seasonally adjusted 0.4% monthly increase in October’s CPI for urban consumers, down from 0.6% in September. Shelter rose 0.3% and accounted for over 30% of the month’s all-items increase. Energy rose 0.7% after a 5.2% rise in September. Core CPI, which excludes food and energy, increased 0.3% in each of August, September and October.'],
    ['Why the year-over-year column is blank','BLS could not collect survey data for October 2025 during a lapse in appropriations. It therefore lacked October 2025 index levels for most CPI series, and October 2026 annual changes were unavailable where that comparison base was missing. A monthly increase compares September with October 2026. It cannot fill the missing 12-month comparison, and annualizing it would answer a different question.'],
    ['What to check in the November release','The official schedule lists November CPI for December 10 at 8:30 a.m. New York time, or 9:30 p.m. in Taipei. Compare the seasonally adjusted monthly numbers on the same basis and check whether the next annual series is available. Review shelter and the energy contribution before attributing any change in headline inflation to a broader trend.'],
   ],
  },
  'zh-hant':{
   title:'美國 10 月 CPI 月增 0.4%，為什麼年增率空白？',
   summary:'10 月 CPI 月增幅由 9 月的 0.6% 降至 0.4%。美國勞工統計局缺少去年同月的比較基期，多數 10 月 CPI 序列因此無法計算年增率。',
   image:'/images/news/20261204-us-cpi.webp',
   imageAlt:'美國 2026 年 8 至 10 月經季節調整的 CPI 月增率。整體 CPI 依序為 0.4%、0.6% 與 0.4%，扣除食品與能源的核心 CPI 每月均為 0.3%。10 月整體 CPI 年增率未提供。',
   sections:[
    ['整體 CPI 月增幅較 9 月放緩','美國勞工統計局公布，採季節調整的都市消費者物價指數月增 0.4%，低於 9 月的 0.6%。居住類價格月增 0.3%，占整體當月漲幅超過三成。能源價格則繼 9 月上升 5.2% 後，10 月再增 0.7%。扣除食品與能源的核心 CPI 在 8、9、10 月均月增 0.3%。'],
    ['去年同月缺資料，無法算今年年增率','因經費中斷，美國勞工統計局未能於 2025 年 10 月收集調查資料，多數 CPI 序列缺少去年 10 月的指數。沒有這個基期，就無法計算對應的今年 10 月年增率。這次月增率比較的是 2026 年 9 月和 10 月。將單月數字年化，也無法補上實際的 12 個月比較。'],
    ['下一次 11 月報告要看什麼','官方時程列出 11 月 CPI 將於紐約時間 12 月 10 日上午 8 時 30 分發布，台北為當晚 9 時 30 分。先比較同口徑的季調月增率，並查當次是否提供年增資料。整體漲幅變化時，再看居住與能源各自有多少貢獻，判斷變化是否來自多數項目。'],
   ],
  },
 },
 {
  ...edition,
  id:'sgov-30-day-sec-yield-vs-trailing-yield',
  observed:'2026-12-02',
  category:'explainer',
  topics:['entry'],
  symbols:['SGOV'],
  sources:[
   {label:'iShares SGOV fund facts and prospectus access', labelZh:'iShares SGOV 基金資料及公開說明書入口', url:'https://www.ishares.com/us/products/314116/ishares-0-3-month'},
   {label:'SEC Form N-1A · standard yield calculation', labelZh:'SEC Form N-1A · 標準化收益率計算', url:'https://www.sec.gov/about/forms/form-n-1a.pdf'},
   {label:'SEC Investor Bulletin · ETF market price, NAV and trading costs', labelZh:'美國 SEC 投資人手冊 · ETF 市價、淨值與交易成本', url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-24'},
  ],
  en:{
   title:'SGOV yield explained in two numbers',
   summary:'On December 2, iShares showed a 3.94% 30-day SEC yield and a 3.64% trailing 12-month yield for SGOV. The two figures describe different periods and cannot predict a specific payout.',
   image:'/images/news/20261204-sgov-yield.webp',
   imageAlt:'SGOV fund facts as of December 2, 2026. The 30-day SEC yield was 3.94 percent, the trailing 12-month yield was 3.64 percent, and the prospectus expense ratio was 0.09 percent.',
   sections:[
    ['Same fund, two measurement windows','SGOV seeks to track a benchmark of U.S. Treasury bills with maturities of zero to three months. The issuer listed a 30-day SEC yield of 3.94% and a trailing 12-month yield of 3.64% as of December 2, 2026. The SEC measure uses recent net investment income over a 30-day window with a standardized annualization formula. The trailing figure summarizes a longer historical distribution window. The difference describes these two measures on that date.'],
    ['Short maturities make reinvestment matter','Bills mature frequently and a rolling fund acquires replacements at prevailing yields. Income can change as new bills enter the portfolio. A Treasury bill held to maturity has its own purchase price and maturity proceeds, while an ETF operates continuously and shareholders trade at market prices. Compare matched dates and yield definitions when reviewing cash-management alternatives.'],
    ['Use a dated quote before evaluating an entry','The fund lists a 0.09% expense ratio. Fund-level expenses already enter the standardized SEC yield calculation, so double-subtracting the expense ratio would understate that published yield. This article has no licensed December 4 market quote or bid–ask spread. Wait rather than turn the yield figures into an entry price. Evaluate a staged cash allocation only after checking a current tradable quote, its spread and the same-timestamp premium or discount to NAV. Retire this comparison when the issuer updates either yield or when the intended holding period no longer matches a zero-to-three-month Treasury-bill exposure. Rate changes, currency conversion and sale before the planned horizon remain event and execution risks.'],
   ],
  },
  'zh-hant':{
   title:'SGOV 的 30 日 SEC 收益率與近 12 個月收益率怎麼看？',
   summary:'iShares 在 12 月 2 日列出 SGOV 的 30 日 SEC 收益率 3.94%，近 12 個月收益率 3.64%。兩個數字反映不同期間，單次配息仍應查實際公告。',
   image:'/images/news/20261204-sgov-yield.webp',
   imageAlt:'SGOV 於 2026 年 12 月 2 日的 30 日 SEC 收益率為 3.94%，近 12 個月收益率為 3.64%，公開說明書所列費用率為 0.09%。',
   sections:[
    ['同一檔基金，兩種衡量期間','SGOV 以追蹤由到期期限零至三個月美國國庫券組成的指數為目標。發行人列出 2026 年 12 月 2 日的 30 日 SEC 收益率為 3.94%，近 12 個月收益率為 3.64%。SEC 口徑按最近 30 日淨投資收益，用標準公式年化。近 12 個月收益率回顧較長期間的歷史配息，兩者差距反映當日這兩種計算結果。'],
    ['換券會改變未來收益','短期國庫券頻繁到期，基金會依當時利率購入替代券。新券逐步進入組合後，基金的收入可能改變。直接買入一張國庫券並持有到期，有個別買入價和到期金額。ETF 則持續運作，投資人以市場價格交易。比較現金管理工具時，先對齊資料日期及收益率口徑。'],
    ['評估進場前先取得同一時間的報價','基金公開說明書列費用率 0.09%。標準化 SEC 收益率的計算已納入基金費用，因此不必再從公布收益率扣一次。本文沒有可授權使用的 12 月 4 日即時市價與買賣價差，不能把收益率直接換成進場價。要評估分批配置現金，先取得可成交報價、價差，以及同一時間相對淨值的折溢價；缺少任一項就先等。發行人更新任一收益率，或預計持有期間已不符合零至三個月國庫券曝險時，這組比較即失效。利率變動、換匯及未到預定期間即賣出，仍是事件與執行風險。'],
   ],
  },
 },
 {
  ...edition,
  id:'ai-infrastructure-capex-cash-and-depreciation',
  disclosed:'2026-10-28',
  category:'industry-analysis',
  symbols:['MSFT'],
  sources:[
   {label:'Microsoft FY27 Q1 earnings release and cash flow statement', labelZh:'微軟 2027 財年第一季財報與現金流量表', url:'https://www.microsoft.com/en-us/investor/earnings/fy-2027-q1/press-release-webcast/'},
   {label:'Microsoft FY27 Q1 earnings call · management capex presentation', labelZh:'微軟第一季法說 · 管理層資本支出口徑', url:'https://www.microsoft.com/en-us/investor/events/fy-2027/earnings-fy-2027-q1'},
   {label:'SEC financial statement guide · income and cash flow statements', labelZh:'美國 SEC 財務報表指南 · 損益及現金流量表', url:'https://www.sec.gov/about/reports-publications/beginners-guide-financial-statements'},
  ],
  en:{
   title:'How to read AI infrastructure capex, cash payments and depreciation',
   summary:'Microsoft’s FY27 Q1 results show why management’s investment measure, cash paid for property and equipment, and the income-statement expense belong on separate lines.',
   image:'/images/news/20261204-ai-capex-cash.webp',
   imageAlt:'Microsoft fiscal 2027 first-quarter cash flow example in billions of U.S. dollars. Operating cash flow of 58.0 minus cash paid for property and equipment of 39.4 equals free cash flow of 18.6. Management separately reported capital expenditure of 45.2.',
   sections:[
    ['Start with the measure being reported','For the quarter ended September 30, 2026, Microsoft management reported $45.2 billion of capital expenditure and $39.4 billion of cash paid for property, plant and equipment. Management said its capex measure recognizes the full principal value of finance leases at lease commencement. Compare both measures with their own historical series. The gap between them cannot be attributed to the finance-lease figure alone.'],
    ['Follow cash and then follow the asset','Microsoft reported roughly $58.0 billion of operating cash flow. Subtracting the $39.4 billion paid for property and equipment reproduces the approximately $18.6 billion of free cash flow discussed on the call. The assets then affect earnings over their useful lives through depreciation. Management said roughly three quarters of capex was for shorter-lived assets including CPUs and GPUs. The company-wide depreciation, amortization and other cash-flow adjustment covers more than this quarter’s AI equipment purchases.'],
    ['What to check as capacity comes online','Compare new cash investment with subsequent revenue growth, gross margins and operating cash flow. Check asset useful lives and lease disclosures when comparing capex measures across companies. Quarter-to-quarter changes can also reflect delivery timing. Microsoft said some third-party capacity deliveries expected in its first quarter were delayed. This is why a series of matched quarters is more informative than a single spending headline.'],
   ],
  },
  'zh-hant':{
   title:'AI 基礎設施資本支出怎麼看？以微軟現金流拆解',
   summary:'微軟同一季公布的資本支出和實付設備現金不同。用這個案例看建置投資、自由現金流與後續折舊如何進入不同報表。',
   image:'/images/news/20261204-ai-capex-cash.webp',
   imageAlt:'微軟 2027 財年第一季現金流圖。營業現金流為 580 億美元，減去購置不動產、廠房及設備支出的 394 億美元，自由現金流為 186 億美元。管理層另報告資本支出為 452 億美元。',
   sections:[
    ['先辨認管理層談的是哪種支出','微軟截至 2026 年 9 月 30 日的季度，管理層報告資本支出共 452 億美元，購置不動產、廠房及設備所支付的現金為 394 億美元。公司說明，在租賃開始時，會把融資租賃本金全額納入其資本支出口徑。兩個數字要各自和歷史同期比較，也不能把差額全部歸為融資租賃。'],
    ['現金先付，設備在使用年限內折舊','微軟當季營業現金流約 580 億美元，扣掉購置不動產、廠房及設備的 394 億美元，約等於法說揭露的自由現金流 186 億美元。設備則會在使用年限內透過折舊反映到獲利。公司指出，約四分之三的資本支出用於包含 CPU 和 GPU 的較短年限資產。集團現金流量表上的折舊、攤銷與其他調整，涵蓋的項目比當季新增的 AI 設備更多。'],
    ['容量上線後再核對收入與毛利','後續可比較新增現金投資與營收、毛利及營業現金流的變化。跨公司比較時也要核對設備使用年限與租賃揭露。季度支出還會受交付時點影響，例如微軟說明，部分原預計第一季交付的第三方容量延後。連續數季以同一口徑比較，較能看清投資和產出之間的進度。'],
   ],
  },
 },
];

export default dailyUsArticles;
