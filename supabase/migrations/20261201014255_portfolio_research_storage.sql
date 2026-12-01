begin;

create table private.portfolio_market_catalogues (
 revision text primary key,
 published_on date not null,
 saved_at timestamptz not null default now(),
 catalogue jsonb not null check (
  jsonb_typeof(catalogue)='object' and catalogue ?& array['schemaVersion','groups','candidates']
  and catalogue->>'schemaVersion'='1' and octet_length(catalogue::text)<=524288
 )
);
alter table private.portfolio_market_catalogues enable row level security;
revoke all on private.portfolio_market_catalogues from public,anon,authenticated;
grant select on private.portfolio_market_catalogues to authenticated;
create policy read_published_market_catalogue on private.portfolio_market_catalogues for select to authenticated
 using (published_on<=(now() at time zone 'Asia/Taipei')::date
  and (select private.verified_member()) and (select private.has_portfolio_research_access()));

create function public.portfolio_market_catalogue()
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select c.catalogue from private.portfolio_market_catalogues c
 where c.published_on<=(now() at time zone 'Asia/Taipei')::date
 order by c.published_on desc,c.saved_at desc,c.revision desc limit 1
$$;

create table private.portfolio_member_reviews (
 review_id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 market text not null check (market in ('US','TW')),
 symbol text not null check (symbol ~ '^[A-Z0-9][A-Z0-9.-]{0,11}$'),
 locale text not null check (locale in ('en','zh-hant')),
 saved_at timestamptz not null default clock_timestamp(),
 review jsonb not null check (
  jsonb_typeof(review)='object' and review ? 'status'
  and (review->>'status' in ('reviewed','web-reviewed')) is true and octet_length(review::text)<=32768
 )
);
create index portfolio_member_reviews_latest on private.portfolio_member_reviews (user_id,market,symbol,locale,saved_at desc,review_id desc);
alter table private.portfolio_member_reviews enable row level security;
revoke all on private.portfolio_member_reviews from public,anon,authenticated;
grant select on private.portfolio_member_reviews to authenticated;
grant insert (user_id,market,symbol,locale,review) on private.portfolio_member_reviews to authenticated;
create policy read_own_member_reviews on private.portfolio_member_reviews for select to authenticated
 using (user_id=(select auth.uid()) and (select private.verified_member()) and (select private.has_portfolio_research_access()));
create policy insert_own_member_reviews on private.portfolio_member_reviews for insert to authenticated
 with check (user_id=(select auth.uid()) and (select private.verified_member()) and (select private.has_portfolio_research_access()));

create function public.portfolio_save_member_review(p_market text,p_symbol text,p_locale text,p_review jsonb)
 returns timestamptz language plpgsql security invoker set search_path = '' as $$
 declare saved timestamptz;
 begin
  if auth.uid() is null or not private.verified_member() or not private.has_portfolio_research_access() then
   raise insufficient_privilege;
  end if;
  if exists (
   select 1 from jsonb_array_elements(coalesce(p_review->'sources','[]'::jsonb) || coalesce(p_review->'events','[]'::jsonb)) as link
   where coalesce(link->>'url','') !~ '^https://[a-zA-Z0-9][a-zA-Z0-9.-]+(/[^[:space:]]*)?$'
  ) then raise invalid_parameter_value; end if;
  insert into private.portfolio_member_reviews (user_id,market,symbol,locale,review)
   values (auth.uid(),p_market,p_symbol,p_locale,p_review) returning saved_at into saved;
  return saved;
 end;
$$;

create function public.portfolio_latest_member_review(p_market text,p_symbol text,p_locale text)
 returns jsonb language sql stable security invoker set search_path = '' as $$
 select r.review || jsonb_build_object('savedAt',r.saved_at)
 from private.portfolio_member_reviews r
 where r.user_id=(select auth.uid()) and r.market=p_market and r.symbol=p_symbol and r.locale=p_locale
 order by r.saved_at desc,r.review_id desc limit 1
$$;

revoke all on function public.portfolio_market_catalogue(),public.portfolio_save_member_review(text,text,text,jsonb),
 public.portfolio_latest_member_review(text,text,text) from public,anon,authenticated;
grant execute on function public.portfolio_market_catalogue(),public.portfolio_save_member_review(text,text,text,jsonb),
 public.portfolio_latest_member_review(text,text,text) to authenticated;

insert into private.portfolio_market_catalogues (revision,published_on,catalogue)
values ('2026-11-30-original-catalogue','2026-11-30',$catalogue$
{
 "schemaVersion": 1,
 "groups": {
  "ai": {
   "title": [
    "AI Watch",
    "AI 觀察清單"
   ],
   "description": [
    "Seven themes · Up to 50 unheld U.S. listings · Research priority rotates by theme.",
    "7 個主題 · 最多 50 檔未持有美股 · 依主題輪流排序。"
   ],
   "categories": [
    {
     "id": "compute",
     "en": "Compute & memory",
     "zh": "運算與記憶體"
    },
    {
     "id": "chipmaking",
     "en": "Chipmaking & design",
     "zh": "製程與設計"
    },
    {
     "id": "infrastructure",
     "en": "Networking, power & cooling",
     "zh": "網路、電力與散熱"
    },
    {
     "id": "software",
     "en": "Enterprise software & data",
     "zh": "企業軟體與資料"
    },
    {
     "id": "cloud",
     "en": "Cloud & AI platforms",
     "zh": "雲端與 AI 平台"
    },
    {
     "id": "security",
     "en": "Cybersecurity",
     "zh": "資安"
    },
    {
     "id": "automation",
     "en": "Robotics & automation",
     "zh": "機器人與自動化"
    }
   ],
   "reviewedOn": "2026-11-30"
  },
  "sp500": {
   "title": [
    "S&P 500 Leaders",
    "S&P 500 大型企業"
   ],
   "description": [
    "Selected large S&P 500 constituents across industries. See SPY for index weights.",
    "按產業精選 S&P 500 大型成分股。指數權重可查 SPY。"
   ],
   "categories": [
    {
     "id": "tech",
     "en": "Technology & online platforms",
     "zh": "科技與網路平台"
    },
    {
     "id": "finance",
     "en": "Banks, payments & insurance",
     "zh": "銀行、支付與保險"
    },
    {
     "id": "consumption",
     "en": "Consumer & retail",
     "zh": "消費與零售"
    },
    {
     "id": "health",
     "en": "Health care",
     "zh": "醫療"
    },
    {
     "id": "industry",
     "en": "Energy & industrials",
     "zh": "能源與工業"
    }
   ],
   "source": "https://www.ssga.com/us/en/intermediary/etfs/state-street-spdr-sp-500-etf-trust-spy",
   "reviewedOn": "2026-11-30"
  },
  "space": {
   "title": [
    "Space Industry",
    "太空產業"
   ],
   "description": [
    "U.S.-listed companies by business. Compare launch milestones, satellite deployment and contract revenue.",
    "依業務整理美國上市企業。可比較發射進度、衛星部署與合約收入。"
   ],
   "categories": [
    {
     "id": "launch",
     "en": "Launch & space systems",
     "zh": "發射與太空系統"
    },
    {
     "id": "satcom",
     "en": "Satellite communications",
     "zh": "衛星通訊"
    },
    {
     "id": "imaging",
     "en": "Earth observation",
     "zh": "地球觀測"
    },
    {
     "id": "infrastructure",
     "en": "Lunar & space infrastructure",
     "zh": "月球任務與太空基礎設施"
    }
   ],
   "reviewedOn": "2026-11-30"
  }
 },
 "candidates": {
  "ai": [
   {
    "symbol": "AMD",
    "name": "Advanced Micro Devices",
    "thesis": [
     "AMD reported record Instinct GPU and EPYC CPU sales in its data-center segment.",
     "AMD 申報資料中心部門的 Instinct GPU 與 EPYC CPU 銷售均創新高。"
    ],
    "url": "https://ir.amd.com/news-events/press-releases/detail/1303/amd-reports-third-quarter-2026-financial-results",
    "profile": true,
    "check": [
     "Track data-center revenue and margins together. Check whether new accelerator deployments broaden the customer base.",
     "同看資料中心營收與利潤率，確認新一代加速器的部署能否擴大客戶基礎。"
    ],
    "risk": [
     "Review competition, delivery execution and customer concentration.",
     "檢查競爭、交付進度與客戶集中度。"
    ],
    "category": "compute",
    "date": "2026-11-03",
    "market": "US"
   },
   {
    "symbol": "MU",
    "name": "Micron Technology",
    "thesis": [
     "Micron linked its fiscal 2026 year-end performance to AI-driven memory demand.",
     "美光在 2026 財年年報新聞稿指出，AI 帶動記憶體需求。"
    ],
    "url": "https://investors.micron.com/news/press-release/2026/Micron-Technology-Inc--Reports-Record-Fiscal-Fourth-Quarter-and-Full-Year-2026-Results/default.aspx",
    "profile": true,
    "check": [
     "Track memory pricing, gross margin and cash flow after capital expenditure. Check any new HBM disclosures.",
     "追蹤記憶體價格、毛利率與扣除資本支出後的現金流，並留意 HBM 新披露。"
    ],
    "risk": [
     "Test how a reversal in memory pricing or higher capacity spending would affect margins.",
     "檢視記憶體價格反轉或擴產支出增加時，毛利率可能如何變化。"
    ],
    "category": "compute",
    "date": "2026-09-30",
    "market": "US"
   },
   {
    "symbol": "TSM",
    "name": "Taiwan Semiconductor Manufacturing",
    "thesis": [
     "Foundry and advanced packaging",
     "晶圓代工與先進封裝"
    ],
    "url": "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=TSM&owner=exclude",
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "NVDA",
    "name": "NVIDIA",
    "thesis": [
     "GPU computing",
     "GPU運算"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001045810&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "AVGO",
    "name": "Broadcom",
    "thesis": [
     "Custom accelerators and networking",
     "客製加速器與網路晶片"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001730168&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "ARM",
    "name": "Arm Holdings",
    "thesis": [
     "Processor IP for data centers and edge devices",
     "資料中心與邊緣裝置的處理器 IP"
    ],
    "url": "https://www.arm.com/markets/artificial-intelligence",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=ARM&owner=exclude",
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "MRVL",
    "name": "Marvell Technology",
    "thesis": [
     "Data-center silicon",
     "資料中心晶片"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001835632&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "QCOM",
    "name": "Qualcomm",
    "thesis": [
     "On-device AI",
     "裝置端AI"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000804328&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "INTC",
    "name": "Intel",
    "thesis": [
     "AI processors and edge computing",
     "AI處理器與邊緣運算"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000050863&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "MPWR",
    "name": "Monolithic Power Systems",
    "thesis": [
     "Power management",
     "電源管理"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001280452&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "ADI",
    "name": "Analog Devices",
    "thesis": [
     "Intelligent edge and signal processing",
     "智慧邊緣與訊號處理"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000006281&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "NXPI",
    "name": "NXP Semiconductors",
    "thesis": [
     "Edge and embedded processing",
     "邊緣與嵌入式處理"
    ],
    "url": "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=NXPI&owner=exclude",
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "ON",
    "name": "onsemi",
    "thesis": [
     "Power and sensing",
     "電源與感測"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001097864&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "TXN",
    "name": "Texas Instruments",
    "thesis": [
     "Analog and embedded devices",
     "類比與嵌入式晶片"
    ],
    "url": "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=TXN&owner=exclude",
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "STM",
    "name": "STMicroelectronics",
    "thesis": [
     "Embedded processors and power devices",
     "嵌入式處理器與功率元件"
    ],
    "url": "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=STM&owner=exclude",
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "MCHP",
    "name": "Microchip Technology",
    "thesis": [
     "Embedded machine learning",
     "嵌入式機器學習"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000827054&owner=exclude",
    "profile": true,
    "check": [
     "Track sales mix and margins for AI-related products.",
     "追蹤 AI 相關產品的營收結構與毛利率。"
    ],
    "risk": [
     "Review supply constraints and customer concentration.",
     "檢查供應限制與客戶集中度。"
    ],
    "market": "US",
    "category": "compute"
   },
   {
    "symbol": "ASML",
    "name": "ASML Holding",
    "thesis": [
     "Lithography equipment",
     "微影設備"
    ],
    "url": "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/holdings/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=ASML&owner=exclude",
    "check": [
     "Track equipment orders or design-tool adoption and margins.",
     "追蹤設備訂單或設計工具採用，以及利潤率。"
    ],
    "risk": [
     "Review semiconductor capital spending and export restrictions.",
     "留意半導體資本支出與出口限制。"
    ],
    "market": "US",
    "category": "chipmaking"
   },
   {
    "symbol": "AMAT",
    "name": "Applied Materials",
    "thesis": [
     "Applied Materials described advanced packaging and transistor development partnerships at its EPIC Center.",
     "應材公告 EPIC Center 的先進封裝與電晶體技術合作。"
    ],
    "url": "https://investor.appliedmaterials.com/news-releases/news-release-details/applied-materials-announces-fourth-quarter-and-fiscal-year-2026",
    "profile": true,
    "check": [
     "Compare semiconductor-systems growth with gross margin and customer capital-spending plans.",
     "對照半導體設備業務成長、毛利率與客戶資本支出計畫。"
    ],
    "risk": [
     "Consider export restrictions and the timing of equipment orders.",
     "留意出口限制及設備訂單時點。"
    ],
    "category": "chipmaking",
    "date": "2026-11-12",
    "market": "US"
   },
   {
    "symbol": "SNPS",
    "name": "Synopsys",
    "thesis": [
     "Synopsys reported strength in design automation and a return to year-over-year growth in design IP.",
     "新思科技財報指出設計自動化表現強勁，設計 IP 恢復年增。"
    ],
    "url": "https://investor.synopsys.com/news/news-details/2026/Synopsys-Posts-Financial-Results-for-Third-Quarter-Fiscal-Year-2026/",
    "profile": true,
    "check": [
     "Separate design automation and IP performance from the effect of the Ansys acquisition.",
     "分開檢視設計自動化、IP 業務，以及併入 Ansys 對數字的影響。"
    ],
    "risk": [
     "Track integration costs and whether margins and cash conversion meet expectations.",
     "追蹤整合成本，以及利潤率和現金轉換率是否符合預期。"
    ],
    "category": "chipmaking",
    "date": "2026-08-26",
    "market": "US"
   },
   {
    "symbol": "LRCX",
    "name": "Lam Research",
    "thesis": [
     "Wafer fabrication equipment",
     "晶圓製造設備"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000707549&owner=exclude",
    "profile": true,
    "check": [
     "Track equipment orders or design-tool adoption and margins.",
     "追蹤設備訂單或設計工具採用，以及利潤率。"
    ],
    "risk": [
     "Review semiconductor capital spending and export restrictions.",
     "留意半導體資本支出與出口限制。"
    ],
    "market": "US",
    "category": "chipmaking"
   },
   {
    "symbol": "CDNS",
    "name": "Cadence Design Systems",
    "thesis": [
     "AI-assisted electronic design",
     "AI輔助電子設計"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000813672&owner=exclude",
    "profile": true,
    "check": [
     "Track equipment orders or design-tool adoption and margins.",
     "追蹤設備訂單或設計工具採用，以及利潤率。"
    ],
    "risk": [
     "Review semiconductor capital spending and export restrictions.",
     "留意半導體資本支出與出口限制。"
    ],
    "market": "US",
    "category": "chipmaking"
   },
   {
    "symbol": "KLAC",
    "name": "KLA",
    "thesis": [
     "Process control and inspection",
     "製程控制與檢測"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000319201&owner=exclude",
    "profile": true,
    "check": [
     "Track equipment orders or design-tool adoption and margins.",
     "追蹤設備訂單或設計工具採用，以及利潤率。"
    ],
    "risk": [
     "Review semiconductor capital spending and export restrictions.",
     "留意半導體資本支出與出口限制。"
    ],
    "market": "US",
    "category": "chipmaking"
   },
   {
    "symbol": "TER",
    "name": "Teradyne",
    "thesis": [
     "Semiconductor test",
     "半導體測試"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000097210&owner=exclude",
    "profile": true,
    "check": [
     "Track equipment orders or design-tool adoption and margins.",
     "追蹤設備訂單或設計工具採用，以及利潤率。"
    ],
    "risk": [
     "Review semiconductor capital spending and export restrictions.",
     "留意半導體資本支出與出口限制。"
    ],
    "market": "US",
    "category": "chipmaking"
   },
   {
    "symbol": "ANET",
    "name": "Arista Networks",
    "thesis": [
     "Arista disclosed rack-scale architectures for AI networking based on open standards.",
     "Arista 公告以開放標準為基礎的機櫃級 AI 網路架構。"
    ],
    "url": "https://www.arista.com/en/company/news/press-release/25025-pr-20261103",
    "profile": true,
    "check": [
     "Track AI Ethernet deployments, customer concentration and changes in gross margin.",
     "追蹤 AI 乙太網路部署、主要客戶集中度及毛利率變化。"
    ],
    "risk": [
     "Check whether large customer orders or competitive pricing could make growth uneven.",
     "檢查大客戶下單節奏與價格競爭是否使成長波動。"
    ],
    "category": "infrastructure",
    "date": "2026-11-03",
    "market": "US"
   },
   {
    "symbol": "VRT",
    "name": "Vertiv",
    "thesis": [
     "Vertiv supplies data-center power and cooling and reported strong organic order growth in Q3 2026.",
     "Vertiv 提供資料中心供電與散熱設備，2026 年第三季公布有機訂單成長。"
    ],
    "url": "https://www.sec.gov/Archives/edgar/data/1674101/000162828026067707/q32026exhibit991vrt10282026.htm",
    "profile": true,
    "check": [
     "Check whether orders convert into sales, operating margins and cash flow.",
     "追蹤訂單是否轉成營收、營業利潤及現金流。"
    ],
    "risk": [
     "Review installation timing, supplier capacity and data-center project delays.",
     "留意安裝進度、供應產能及資料中心專案延後。"
    ],
    "category": "infrastructure",
    "date": "2026-10-28",
    "market": "US"
   },
   {
    "symbol": "ETN",
    "name": "Eaton",
    "thesis": [
     "Data-center power infrastructure",
     "資料中心電力基礎設施"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001551182&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "DELL",
    "name": "Dell Technologies",
    "thesis": [
     "AI servers",
     "AI伺服器"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001571996&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "HPE",
    "name": "Hewlett Packard Enterprise",
    "thesis": [
     "AI systems and networking",
     "AI系統與網路"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001645590&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "EQIX",
    "name": "Equinix",
    "thesis": [
     "Data centers and interconnection",
     "資料中心與互連"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001101239&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "SMCI",
    "name": "Super Micro Computer",
    "thesis": [
     "AI servers and rack systems",
     "AI伺服器與機櫃系統"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001375365&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "CSCO",
    "name": "Cisco Systems",
    "thesis": [
     "AI networking infrastructure",
     "AI網路基礎設施"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000858877&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "DLR",
    "name": "Digital Realty",
    "thesis": [
     "Data-center infrastructure",
     "資料中心基礎設施"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001297996&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "APLD",
    "name": "Applied Digital",
    "thesis": [
     "High-performance computing data centers",
     "高效能運算資料中心"
    ],
    "url": "https://www.globalxetfs.com/funds/dtcr/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=APLD&owner=exclude",
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "NTAP",
    "name": "NetApp",
    "thesis": [
     "AI data infrastructure",
     "AI資料基礎設施"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001002047&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "P",
    "name": "Everpure",
    "thesis": [
     "AI data storage; formerly Pure Storage",
     "AI資料儲存；原Pure Storage"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001474432&owner=exclude",
    "profile": true,
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "GDS",
    "name": "GDS Holdings",
    "thesis": [
     "Data-center capacity",
     "資料中心容量"
    ],
    "url": "https://www.globalxetfs.com/funds/dtcr/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=GDS&owner=exclude",
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "VNET",
    "name": "VNET Group",
    "thesis": [
     "Data-center capacity",
     "資料中心容量"
    ],
    "url": "https://assets.globalxetfs.com/funds/documents/dtcr/Fact-Sheet_DTCR.pdf",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=VNET&owner=exclude",
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "AMT",
    "name": "American Tower",
    "thesis": [
     "Tower infrastructure and data-center exposure",
     "通訊塔與資料中心業務"
    ],
    "url": "https://www.globalxetfs.com/funds/dtcr/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=AMT&owner=exclude",
    "check": [
     "Track capacity, bookings and cash conversion.",
     "追蹤容量、接單與現金轉換。"
    ],
    "risk": [
     "Review installation schedules, power availability and financing.",
     "檢查安裝時程、供電及融資。"
    ],
    "market": "US",
    "category": "infrastructure"
   },
   {
    "symbol": "SNOW",
    "name": "Snowflake",
    "thesis": [
     "AI data platforms",
     "AI資料平台"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001640147&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "PLTR",
    "name": "Palantir Technologies",
    "thesis": [
     "AI decision platforms",
     "AI決策平台"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001321655&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "NOW",
    "name": "ServiceNow",
    "thesis": [
     "AI workflow automation",
     "AI流程自動化"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001373715&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "CRM",
    "name": "Salesforce",
    "thesis": [
     "Enterprise AI agents",
     "企業AI代理"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001108524&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "SAP",
    "name": "SAP",
    "thesis": [
     "Enterprise software and embedded AI",
     "企業軟體與內嵌 AI"
    ],
    "url": "https://www.globalxetfs.com/funds/aiq",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=SAP&owner=exclude",
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "MDB",
    "name": "MongoDB",
    "thesis": [
     "Databases for AI applications",
     "AI應用資料庫"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001441816&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "ADBE",
    "name": "Adobe",
    "thesis": [
     "Generative creative AI",
     "生成式創意AI"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000796343&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "ADSK",
    "name": "Autodesk",
    "thesis": [
     "AI-assisted design",
     "AI輔助設計"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000769397&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "PTC",
    "name": "PTC",
    "thesis": [
     "Industrial engineering software",
     "工業工程軟體"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000857005&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "AI",
    "name": "C3.ai",
    "thesis": [
     "Enterprise AI applications",
     "企業AI應用"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001577526&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "SOUN",
    "name": "SoundHound AI",
    "thesis": [
     "Voice AI",
     "語音AI"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001840856&owner=exclude",
    "profile": true,
    "check": [
     "Check paid adoption and recurring revenue.",
     "核對付費採用與經常性收入。"
    ],
    "risk": [
     "Review renewal pricing and AI delivery costs.",
     "留意續約價格及 AI 交付成本。"
    ],
    "market": "US",
    "category": "software"
   },
   {
    "symbol": "GOOGL",
    "name": "Alphabet",
    "thesis": [
     "Google Cloud and AI models",
     "Google Cloud與AI模型"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001652044&owner=exclude",
    "profile": true,
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "ORCL",
    "name": "Oracle",
    "thesis": [
     "Cloud AI infrastructure",
     "雲端AI基礎設施"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001341439&owner=exclude",
    "profile": true,
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "MSFT",
    "name": "Microsoft",
    "thesis": [
     "Azure and Copilot",
     "Azure與Copilot"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000789019&owner=exclude",
    "profile": true,
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "AMZN",
    "name": "Amazon",
    "thesis": [
     "AWS AI services",
     "AWS AI服務"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001018724&owner=exclude",
    "profile": true,
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "CRWV",
    "name": "CoreWeave",
    "thesis": [
     "GPU cloud infrastructure",
     "GPU 雲端基礎設施"
    ],
    "url": "https://investors.coreweave.com/financials/quarterly-results/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=CRWV&owner=exclude",
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "NBIS",
    "name": "Nebius Group",
    "thesis": [
     "AI cloud infrastructure",
     "AI 雲端基礎設施"
    ],
    "url": "https://nebius.com/newsroom/nebius-reports-third-quarter-2026-financial-results",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=NBIS&owner=exclude",
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "META",
    "name": "Meta Platforms",
    "thesis": [
     "AI models and applications",
     "AI模型與應用"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001326801&owner=exclude",
    "profile": true,
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "IBM",
    "name": "IBM",
    "thesis": [
     "Enterprise AI platforms",
     "企業AI平台"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0000051143&owner=exclude",
    "profile": true,
    "check": [
     "Track cloud demand, capital spending and capacity utilization.",
     "追蹤雲端需求、資本支出與容量利用率。"
    ],
    "risk": [
     "Review cash conversion and the reliance on large customers.",
     "檢查現金轉換與對大客戶的依賴。"
    ],
    "market": "US",
    "category": "cloud"
   },
   {
    "symbol": "CRWD",
    "name": "CrowdStrike",
    "thesis": [
     "CrowdStrike disclosed Falcon Flex recurring revenue and cash flow, providing metrics for studying the security platform.",
     "CrowdStrike 披露 Falcon Flex 相關經常性收入及現金流，可用於研究資安平台的採用情況。"
    ],
    "url": "https://www.sec.gov/Archives/edgar/data/1535527/000153552726000029/crwd-20260826xex991.htm",
    "profile": true,
    "check": [
     "Review net new recurring revenue, free cash flow and share-based compensation together.",
     "並看新增經常性收入、自由現金流與股票薪酬。"
    ],
    "risk": [
     "Review renewal pricing, competition and reliance on new module adoption.",
     "檢查續約價格、競爭及成長對新模組採用的依賴。"
    ],
    "category": "security",
    "date": "2026-08-26",
    "market": "US"
   },
   {
    "symbol": "PANW",
    "name": "Palo Alto Networks",
    "thesis": [
     "AI security platforms",
     "AI資安平台"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001327567&owner=exclude",
    "profile": true,
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "ZS",
    "name": "Zscaler",
    "thesis": [
     "AI and zero-trust security",
     "AI與零信任資安"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001713683&owner=exclude",
    "profile": true,
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "FTNT",
    "name": "Fortinet",
    "thesis": [
     "AI-assisted threat detection",
     "AI輔助威脅偵測"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001262039&owner=exclude",
    "profile": true,
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "DDOG",
    "name": "Datadog",
    "thesis": [
     "AI application observability",
     "AI應用可觀測性"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001561550&owner=exclude",
    "profile": true,
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "NET",
    "name": "Cloudflare",
    "thesis": [
     "Network security and edge computing",
     "網路資安與邊緣運算"
    ],
    "url": "https://www.cloudflare.com/developer-platform/products/workers-ai/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=NET&owner=exclude",
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "RBRK",
    "name": "Rubrik",
    "thesis": [
     "Data protection and cyber recovery",
     "資料保護與資安復原"
    ],
    "url": "https://ir.rubrik.com/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=RBRK&owner=exclude",
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "OKTA",
    "name": "Okta",
    "thesis": [
     "Identity and access management",
     "身分驗證與存取管理"
    ],
    "url": "https://www.wisdomtree.com/us/products/megatrends/wcbr",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=OKTA&owner=exclude",
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "S",
    "name": "SentinelOne",
    "thesis": [
     "Endpoint and cloud security",
     "端點與雲端資安"
    ],
    "url": "https://www.wisdomtree.com/us/products/megatrends/wcbr",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=S&owner=exclude",
    "check": [
     "Track recurring revenue, renewal and cash flow.",
     "追蹤經常性收入、續約率與現金流。"
    ],
    "risk": [
     "Review competition and uptake of new services.",
     "檢查競爭與新服務採用。"
    ],
    "market": "US",
    "category": "security"
   },
   {
    "symbol": "SYM",
    "name": "Symbotic",
    "thesis": [
     "Warehouse robotics and automation",
     "倉儲機器人與自動化"
    ],
    "url": "https://www.globalxetfs.com/funds/botz/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=SYM&owner=exclude",
    "check": [
     "Track installations, customer adoption and unit economics.",
     "追蹤實際部署、客戶採用與單位經濟效益。"
    ],
    "risk": [
     "Review rollout costs, delays and commercial adoption.",
     "留意導入成本、延期與商業採用進度。"
    ],
    "market": "US",
    "category": "automation"
   },
   {
    "symbol": "CGNX",
    "name": "Cognex",
    "thesis": [
     "Industrial machine vision",
     "工業機器視覺"
    ],
    "url": "https://www.globalxetfs.com/funds/botz/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=CGNX&owner=exclude",
    "check": [
     "Track installations, customer adoption and unit economics.",
     "追蹤實際部署、客戶採用與單位經濟效益。"
    ],
    "risk": [
     "Review rollout costs, delays and commercial adoption.",
     "留意導入成本、延期與商業採用進度。"
    ],
    "market": "US",
    "category": "automation"
   },
   {
    "symbol": "ISRG",
    "name": "Intuitive Surgical",
    "thesis": [
     "Surgical robotics",
     "手術機器人"
    ],
    "url": "https://www.globalxetfs.com/funds/botz/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=ISRG&owner=exclude",
    "check": [
     "Track installations, customer adoption and unit economics.",
     "追蹤實際部署、客戶採用與單位經濟效益。"
    ],
    "risk": [
     "Review rollout costs, delays and commercial adoption.",
     "留意導入成本、延期與商業採用進度。"
    ],
    "market": "US",
    "category": "automation"
   },
   {
    "symbol": "PATH",
    "name": "UiPath",
    "thesis": [
     "Agentic automation",
     "代理式自動化"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=0001734722&owner=exclude",
    "profile": true,
    "check": [
     "Track installations, customer adoption and unit economics.",
     "追蹤實際部署、客戶採用與單位經濟效益。"
    ],
    "risk": [
     "Review rollout costs, delays and commercial adoption.",
     "留意導入成本、延期與商業採用進度。"
    ],
    "market": "US",
    "category": "automation"
   },
   {
    "symbol": "TSLA",
    "name": "Tesla",
    "thesis": [
     "Autonomous systems and robotics development",
     "自動駕駛與機器人開發"
    ],
    "url": "https://www.globalxetfs.com/funds/aiq",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=TSLA&owner=exclude",
    "check": [
     "Track installations, customer adoption and unit economics.",
     "追蹤實際部署、客戶採用與單位經濟效益。"
    ],
    "risk": [
     "Review rollout costs, delays and commercial adoption.",
     "留意導入成本、延期與商業採用進度。"
    ],
    "market": "US",
    "category": "automation"
   },
   {
    "symbol": "AUR",
    "name": "Aurora Innovation",
    "thesis": [
     "Autonomous trucking",
     "自動駕駛卡車"
    ],
    "url": "https://www.globalxetfs.com/funds/botz/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=AUR&owner=exclude",
    "check": [
     "Track installations, customer adoption and unit economics.",
     "追蹤實際部署、客戶採用與單位經濟效益。"
    ],
    "risk": [
     "Review rollout costs, delays and commercial adoption.",
     "留意導入成本、延期與商業採用進度。"
    ],
    "market": "US",
    "category": "automation"
   }
  ],
  "sp500": [
   {
    "symbol": "MSFT",
    "name": "Microsoft",
    "market": "US",
    "category": "tech",
    "thesis": [
     "Azure and enterprise software provide exposure to cloud and AI spending.",
     "Azure 與企業軟體可用來觀察雲端與 AI 支出。"
    ],
    "check": [
     "Compare Azure growth, cloud margins and operating cash flow after data-center investment.",
     "比較 Azure 成長、雲端毛利率與扣除資料中心投資後的現金流。"
    ],
    "risk": [
     "Track whether AI infrastructure costs rise faster than related revenue.",
     "留意 AI 基礎設施成本是否比相關營收成長更快。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=789019&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=789019&owner=exclude"
   },
   {
    "symbol": "JPM",
    "name": "JPMorgan Chase",
    "market": "US",
    "category": "finance",
    "thesis": [
     "Its lending and capital-markets businesses reflect different parts of the financial cycle.",
     "放款與資本市場業務可反映金融景氣的不同面向。"
    ],
    "check": [
     "Watch net interest income, credit-card charge-offs and loan-loss reserves.",
     "追蹤淨利息收入、信用卡呆帳率與貸款損失準備。"
    ],
    "risk": [
     "Check deposit costs and credit losses as rates change.",
     "利率變動時，檢視存款成本與信用損失。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=19617&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=19617&owner=exclude"
   },
   {
    "symbol": "WMT",
    "name": "Walmart",
    "market": "US",
    "category": "consumption",
    "thesis": [
     "Grocery and discount retail make Walmart a gauge of everyday U.S. spending.",
     "雜貨與平價零售反映美國家庭的日常支出。"
    ],
    "check": [
     "Compare U.S. comparable sales, transaction counts and operating margin.",
     "比較美國同店銷售、交易筆數和營業利益率。"
    ],
    "risk": [
     "Track freight, wages and pressure from the grocery sales mix.",
     "留意運費、薪資與雜貨銷售占比對利潤的壓力。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=104169&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=104169&owner=exclude"
   },
   {
    "symbol": "LLY",
    "name": "Eli Lilly",
    "market": "US",
    "category": "health",
    "thesis": [
     "Diabetes and weight-management medicines link sales to manufacturing capacity and coverage.",
     "糖尿病與體重管理用藥的銷售，受產能和保險給付影響。"
    ],
    "check": [
     "Track prescription volume, realized prices and manufacturing expansion.",
     "追蹤處方量、實際售價與產能擴張進度。"
    ],
    "risk": [
     "Watch trial results, reimbursement and competition.",
     "留意臨床結果、給付條件與競爭產品。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=59478&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=59478&owner=exclude"
   },
   {
    "symbol": "XOM",
    "name": "ExxonMobil",
    "market": "US",
    "category": "industry",
    "thesis": [
     "Oil and gas production and refining give exposure to both commodity prices and refining margins.",
     "油氣生產與煉油業務同時受到原油價格和煉油利差影響。"
    ],
    "check": [
     "Compare production, refining margins and cash available after capital spending.",
     "比較產量、煉油利差與扣除資本支出後的現金流。"
    ],
    "risk": [
     "Review oil price sensitivity and the cost of major projects.",
     "檢視油價敏感度與大型專案成本。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=34088&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=34088&owner=exclude"
   },
   {
    "symbol": "AAPL",
    "name": "Apple",
    "market": "US",
    "category": "tech",
    "thesis": [
     "Device upgrades and services provide two ways to track demand across Apple’s installed base.",
     "裝置換機與服務收入可反映既有用戶的需求。"
    ],
    "check": [
     "Compare iPhone revenue, Services growth and total gross margin.",
     "比較 iPhone 營收、服務成長與整體毛利率。"
    ],
    "risk": [
     "Check purchase cycles, regional demand and App Store regulation.",
     "留意換機週期、區域需求與 App Store 監管。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=320193&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=320193&owner=exclude"
   },
   {
    "symbol": "NVDA",
    "name": "NVIDIA",
    "market": "US",
    "category": "tech",
    "thesis": [
     "Data-center accelerators and networking reflect AI infrastructure demand.",
     "資料中心加速器與網路產品反映 AI 基礎設施需求。"
    ],
    "check": [
     "Track data-center sales, product transition costs and gross margin.",
     "追蹤資料中心銷售、產品換代成本與毛利率。"
    ],
    "risk": [
     "Review export restrictions and reliance on the largest buyers.",
     "留意出口限制與大型客戶集中度。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1045810&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1045810&owner=exclude"
   },
   {
    "symbol": "AMZN",
    "name": "Amazon",
    "market": "US",
    "category": "tech",
    "thesis": [
     "AWS and online retail give two distinct views of enterprise and consumer spending.",
     "AWS 與網路零售分別反映企業支出和消費需求。"
    ],
    "check": [
     "Compare AWS growth and margin with retail margin and total capital spending.",
     "比較 AWS 成長與利潤率、零售利潤率，以及整體資本支出。"
    ],
    "risk": [
     "Watch whether data-center spending slows free cash flow growth.",
     "留意資料中心支出是否拖慢自由現金流成長。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1018724&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1018724&owner=exclude"
   },
   {
    "symbol": "GOOGL",
    "name": "Alphabet",
    "market": "US",
    "category": "tech",
    "thesis": [
     "Search advertising and Google Cloud expose different sides of AI commercialization.",
     "搜尋廣告與 Google Cloud 提供兩個觀察 AI 商業化的角度。"
    ],
    "check": [
     "Compare search ad revenue, Cloud margins and capital spending.",
     "比較搜尋廣告營收、雲端利潤率及資本支出。"
    ],
    "risk": [
     "Track search competition and regulatory remedies.",
     "留意搜尋競爭與監管要求的業務調整。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1652044&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1652044&owner=exclude"
   },
   {
    "symbol": "V",
    "name": "Visa",
    "market": "US",
    "category": "finance",
    "thesis": [
     "Card payment volumes and cross-border spending help track household spending and travel.",
     "刷卡交易額與跨境消費可反映家庭支出和旅遊需求。"
    ],
    "check": [
     "Track payment volume, cross-border volume and incentives paid to clients.",
     "追蹤支付金額、跨境交易量與支付給客戶的獎勵。"
    ],
    "risk": [
     "Watch regulatory changes to fees and competition from other payment networks.",
     "留意費率監管與其他支付網路的競爭。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1403161&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1403161&owner=exclude"
   },
   {
    "symbol": "BRK.B",
    "name": "Berkshire Hathaway",
    "market": "US",
    "category": "finance",
    "thesis": [
     "Insurance and operating businesses provide a view across several parts of the U.S. economy.",
     "保險與旗下營運事業涵蓋美國經濟的多個面向。"
    ],
    "check": [
     "Track insurance underwriting profit, cash deployment and operating earnings by segment.",
     "追蹤承保利益、現金用途與各部門營業收益。"
    ],
    "risk": [
     "Review large insurance losses and capital allocation decisions.",
     "檢視大型保險理賠與資本配置決策。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1067983&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1067983&owner=exclude"
   },
   {
    "symbol": "COST",
    "name": "Costco",
    "market": "US",
    "category": "consumption",
    "thesis": [
     "Membership fees and warehouse traffic let you track customer retention and spending.",
     "會員費與賣場來客數可用來觀察顧客續約和消費。"
    ],
    "check": [
     "Compare membership renewal, traffic and comparable sales excluding fuel and currency effects.",
     "比較續約率、來客數及排除油價與匯率後的同店銷售。"
    ],
    "risk": [
     "Review the impact of wages and a weaker sales mix on warehouse margins.",
     "檢視薪資和商品銷售組合對賣場利潤的影響。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=909832&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=909832&owner=exclude"
   },
   {
    "symbol": "JNJ",
    "name": "Johnson & Johnson",
    "market": "US",
    "category": "health",
    "thesis": [
     "Pharmaceuticals and medical devices give two sources of health-care growth.",
     "藥品與醫療器材是兩項可分別追蹤的醫療業務。"
    ],
    "check": [
     "Compare drug sales after patent expirations, new products and medical device growth.",
     "比較專利到期後的藥品銷售、新品貢獻與醫療器材成長。"
    ],
    "risk": [
     "Watch drug approvals, generic competition and material legal costs.",
     "留意藥品核准、學名藥競爭與重大訴訟成本。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=200406&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=200406&owner=exclude"
   },
   {
    "symbol": "CVX",
    "name": "Chevron",
    "market": "US",
    "category": "industry",
    "thesis": [
     "Its upstream and downstream businesses respond differently to oil prices.",
     "上游開採和下游煉油對油價變化的反應不同。"
    ],
    "check": [
     "Track production, realized oil prices and capital spending against operating cash flow.",
     "比較產量、實際油價與資本支出占營運現金流的比重。"
    ],
    "risk": [
     "Monitor project cost and timing, and cash coverage of shareholder distributions.",
     "留意專案成本、時程與現金流能否支應股東回饋。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=93410&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=93410&owner=exclude"
   },
   {
    "symbol": "CAT",
    "name": "Caterpillar",
    "market": "US",
    "category": "industry",
    "thesis": [
     "Equipment orders reflect construction and mining demand, while power systems capture energy projects.",
     "設備訂單反映工程與礦業需求，動力系統則反映能源專案需求。"
    ],
    "check": [
     "Track dealer inventory, end-user sales and margins by business.",
     "追蹤經銷商庫存、終端銷售及各事業部利潤率。"
    ],
    "risk": [
     "Check if demand slows as dealer inventories build.",
     "留意終端需求放緩時，經銷商庫存是否同步增加。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=18230&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=18230&owner=exclude"
   }
  ],
  "space": [
   {
    "symbol": "SPCX",
    "name": "SpaceX",
    "market": "US",
    "category": "launch",
    "thesis": [
     "Starlink connectivity and launch services provide two distinct sources of space revenue.",
     "Starlink 連線服務和火箭發射是兩種可分開追蹤的收入來源。"
    ],
    "check": [
     "Compare Starlink subscribers and margins, launch cadence and capital spending.",
     "比較 Starlink 用戶數與利潤率、火箭發射頻率及資本支出。"
    ],
    "risk": [
     "Track launch delays, regulatory approvals and the cash cost of fleet expansion.",
     "留意發射延誤、監管許可與擴充星座的現金支出。"
    ],
    "url": "https://ir.spacex.com/",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1181412&owner=exclude"
   },
   {
    "symbol": "ASTS",
    "name": "AST SpaceMobile",
    "market": "US",
    "category": "satcom",
    "thesis": [
     "Its satellite network is designed to connect directly to standard mobile phones.",
     "衛星網路以直接連接一般手機為目標。"
    ],
    "check": [
     "Track satellites commissioned, carrier service launches and contracted revenue.",
     "追蹤啟用的衛星數、電信合作商開通服務的進度與合約收入。"
    ],
    "risk": [
     "Watch spectrum approval, manufacturing delays and future funding needs.",
     "留意頻譜許可、製造延誤與後續資金需求。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1780312&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1780312&owner=exclude"
   },
   {
    "symbol": "PL",
    "name": "Planet Labs",
    "market": "US",
    "category": "imaging",
    "thesis": [
     "Recurring satellite imagery supports agriculture, mapping and government monitoring.",
     "定期衛星影像可用於農業、地圖與政府監測。"
    ],
    "check": [
     "Track recurring revenue, customer renewals and next-generation satellite deployments.",
     "追蹤經常性收入、客戶續約與新一代衛星部署。"
    ],
    "risk": [
     "Review satellite replenishment costs and the timing of large contracts.",
     "檢視衛星汰換成本與大型合約的認列時程。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1836833&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1836833&owner=exclude"
   },
   {
    "symbol": "LUNR",
    "name": "Intuitive Machines",
    "market": "US",
    "category": "infrastructure",
    "thesis": [
     "Lunar payload delivery and communications services depend on mission milestones.",
     "月球載荷運送與通訊服務仰賴各任務按里程碑推進。"
    ],
    "check": [
     "Track launch and landing milestones, funded NASA work and cash collection.",
     "追蹤發射與登月里程碑、已獲預算的 NASA 專案與收款。"
    ],
    "risk": [
     "Watch mission delays, performance obligations and customer concentration.",
     "留意任務延後、履約條件與客戶集中度。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1844452&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1844452&owner=exclude"
   },
   {
    "symbol": "RKLB",
    "name": "Rocket Lab",
    "market": "US",
    "category": "launch",
    "thesis": [
     "Rocket launches and spacecraft components offer two exposures to demand for space missions.",
     "火箭發射與太空系統零組件分別反映任務需求。"
    ],
    "check": [
     "Track Electron mission cadence, Neutron milestones and space-systems backlog conversion.",
     "追蹤 Electron 發射頻率、Neutron 研發里程碑與太空系統訂單轉營收進度。"
    ],
    "risk": [
     "Review development costs, mission delays and available cash.",
     "檢視開發成本、任務延誤與可用現金。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1819994&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1819994&owner=exclude"
   },
   {
    "symbol": "IRDM",
    "name": "Iridium Communications",
    "market": "US",
    "category": "satcom",
    "thesis": [
     "Its satellite network supports recurring voice, data and IoT service subscriptions.",
     "衛星網路提供語音、資料和物聯網定期訂閱服務。"
    ],
    "check": [
     "Track commercial subscriber growth, service revenue per user and network replacement costs.",
     "追蹤商業用戶成長、每位用戶服務收入與衛星網路汰換成本。"
    ],
    "risk": [
     "Review competition, contract renewals and future constellation investment.",
     "留意競爭、合約續約與未來衛星星座投資。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1418819&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1418819&owner=exclude"
   },
   {
    "symbol": "BKSY",
    "name": "BlackSky",
    "market": "US",
    "category": "imaging",
    "thesis": [
     "High-frequency imagery and analytics serve customers that need timely monitoring.",
     "高頻率衛星影像和分析服務面向需要即時監測的客戶。"
    ],
    "check": [
     "Track new satellite capacity, funded government contracts and revenue recognized.",
     "追蹤新衛星產能、已取得預算的政府合約與已認列收入。"
    ],
    "risk": [
     "Check government customer concentration and satellite deployment risk.",
     "檢視政府客戶集中度與衛星部署風險。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1753539&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1753539&owner=exclude"
   },
   {
    "symbol": "RDW",
    "name": "Redwire",
    "market": "US",
    "category": "infrastructure",
    "thesis": [
     "Satellite components and mission hardware give exposure to space infrastructure and defense spending.",
     "衛星零組件與任務設備可用來觀察太空基礎設施及國防支出需求。"
    ],
    "check": [
     "Track booked orders, cash collection and space and defense margins.",
     "追蹤新訂單、收款及太空與國防業務毛利率。"
    ],
    "risk": [
     "Review integration costs, financing and the timing of program milestones.",
     "留意整合成本、融資需求與專案里程碑時點。"
    ],
    "url": "https://www.sec.gov/edgar/browse/?CIK=1819810&owner=exclude",
    "filings": "https://www.sec.gov/edgar/browse/?CIK=1819810&owner=exclude"
   }
  ]
 }
}
$catalogue$::jsonb);

commit;
