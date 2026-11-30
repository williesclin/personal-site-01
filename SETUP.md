# QuantPath Labs — 第一版

這是可操作原型與可部署至自己 Cloudflare 帳號的第一版程式。
網站品牌：QuantPath Labs；預定網域：https://quantpathlabs.com。

## 本次交付狀態

- 已完成：公開首頁、註冊/登入/重設頁、會員概覽、樂透統計介面、隨機選號、規劃儲存、支出/獎金紀錄、CSV 匯出、文章編輯、會員唯讀名單、模型 JSON 報告匯入、同條件比較、手動驗證、版本指標發布與回復、操作紀錄。
- 示範模式：合成開獎與模型資料；僅存在使用者目前瀏覽器 localStorage。管理員示範入口公開可用，不構成正式管理權限。
- 已備妥但待接線：Cloudflare Worker API、Supabase Email 帳密流程、資料庫 RLS、獨立研究資料庫。正式 API 不信任瀏覽器示範狀態或傳來的角色。
- 尚未完成：使用者 Cloudflare 帳號的實際部署與網域綁定、Supabase 專案與寄信設定、真實開獎資料匯入、真實跨帳號與寄信端到端驗收。
- 模型上傳範圍：JSON 實驗報告與模型版本 metadata；不執行 Python，不上傳/執行任意模型權重，也不自動重跑驗證。發布切換報告版本指標，不等於部署推論引擎。
- 會員管理第一版為唯讀。管理員角色僅由專案擁有者在資料庫授予。

## 快速檢視

開啟另附的 `QuantPath_Labs_V1_Preview.html`，點「體驗會員工作台」。
本機預覽不會寄出任何驗證信，也不會建立真實會員。

## Cloudflare 上線步驟（由網站擁有者帳號進行）

1. 安裝 Node.js 22.13 以上與 package.json 指定版本的 pnpm，執行 `pnpm install --frozen-lockfile`。
2. `pnpm build:cloudflare`。程式輸出到 `cloudflare-dist/`。
3. 使用 `pnpm exec wrangler login` 登入你自己的 Cloudflare 帳號。
4. 若要先上線可操作示範，直接 `pnpm deploy:cloudflare`，此時沒有任何 Supabase 設定，所有正式會員 API 都會拒絕服務。
5. 在 Cloudflare Worker 的 Settings → Domains & Routes，新增 Custom Domain `quantpathlabs.com`。不要複製其他人帳號的 DNS 記錄。
6. 如需 www，另新增 `www.quantpathlabs.com` 或設定轉址。

## 接上正式會員（需新建或由你授權的 Supabase 專案）

1. 建立 MEMBER 專案，在 SQL Editor 執行一次 `database/members.sql`。
2. Auth → Email：啟用 Confirm Email；停用匿名使用者；Site URL 設成 `https://quantpathlabs.com`；允許 `/` 與 `/reset-password.html` 重導向。
3. 設定正式 SMTP 與寄件網域驗證、Auth rate limit。使用 Supabase 預設驗證/重設範本與 implicit redirect；重設頁會讀取 recovery fragment，立即移除網址中的 token。
4. 在 Cloudflare Worker 加入秘密：`SUPABASE_URL` 與 `SUPABASE_ANON_KEY`。`SITE_URL` 在 wrangler.jsonc，若先測 workers.dev，請改成實際來源網址並同步 Auth 的允許重導向。
5. 註冊你自己的帳號、完成驗證。由 Supabase SQL Editor 對此已驗證帳號的 UUID 授予 admin。範例在 members.sql 最後；不可用前端欄位或 signup metadata 設定管理員。
6. 會員登入後只會透過 HttpOnly、Secure、SameSite=Lax cookie 帶入 session；不把 bearer token 放在 localStorage。登入有效期最長一小時，到期重新登入。
7. 不要放 MEMBER 的 service-role key 到此應用程式。會員資料請求使用會員 JWT，仍受資料庫 RLS 檢查。

## 模型研究區獨立接線

1. 建立另一個 RESEARCH Supabase 專案，執行 `database/research.sql`。
2. 設定 Worker 秘密 `LAB_SUPABASE_URL`、`LAB_SUPABASE_SERVICE_KEY`。
3. 研究專案不開放 anon/authenticated 讀寫。後端先驗證 MEMBER 帳號及 admin 身分，才允許研究服務操作。
4. 實驗版本只新增不覆寫；發布/回復透過單一資料庫交易鎖定狀態，保留稽核紀錄。
5. 報告檔名與 SHA-256 為匯入資料的識別紀錄，不代表內容已被獨立驗證。正式發版前需人工作成檢核。

## 正式驗收必做

- 帳號 A 未驗證不能登入；驗證後可登入；錯誤/過期憑證被拒絕。
- 帳號 A 建立規劃與支出，B 即使知道其 UUID 也無法透過 API 或 Supabase REST 讀写。
- 一般會員不能讀研究資料、會員名單或發布模型；修改瀏覽器狀態不能提升權限。
- 註冊信、忘記密碼、重新登入、登出撤销都須使用實際寄信服務測試。
- 確認手機排版、實際資料來源、備份與帳單上限後，再邀請第一批正式會員。

## 已執行驗證

- TypeScript 型別檢查、前端與 Worker 正式編譯。
- 自動檢查彩種號碼範圍、每批不重複、無效輸入拒絕、不同測試條件不得比較。
- API 無設定拒絕、未登入拒絕、跨來源寫入拒絕、一般會員不得發布模型（使用 mock 身分回應）。
- 瀏覽器檢查主要桌面介面、預算超支阻擋、產生/儲存規劃、JSON 匯入、不同資料集比較阻擋、紀錄新增、版本發布與回復。
- 未用真實 Supabase 專案執行 SQL/RLS 或寄信驗收；此項不可宣稱已驗證。

## 開發

`pnpm dev` 啟動 Vinext 預覽。預覽 `/api/session` 固定未連接，避免誤收正式帳號。
正式 Cloudflare 使用獨立 Vite client + Worker 編譯路徑，共用同一組畫面與 domain.ts。
`node --experimental-strip-types tests/domain.test.mjs`；`node tests/security.test.mjs`（先 build:cloudflare）。

WebMCP 導覽工具已採功能偵測註冊；本次瀏覽器未提供 modelContext，因此未驗證該工具。一般點選操作不受影響。


## Action Intelligence / AI Model Studio (2026-09-29)

- 會員投資 Dashboard 已改為 Action-first：登入後先看到「今天的決策佇列」，再進入財報、ETF、新聞與證據工具。
- Action 狀態採研究語意（Add review / Hold review / Trim review / Watch / No released action），不直接下交易指令。
- 模型層已預留 Fundamental、Valuation、Momentum、Event、Macro、Risk 六個維度；每個模型都有 enabled、weight、draft/shadow/validated 狀態。
- 管理員可在 AI Model Studio 修改模型權重、驗證狀態、最低模型數、最低信心門檻與 Shadow/Released 模式。每次儲存建立新版本，不覆寫舊版本。
- 發布採 fail-closed：Released mode 除了要求最低數量的 enabled models 全部標記 validated，伺服器還會核對同一設定版本的 90 天基準調整評估；每個合格模型至少需 30 個樣本、20 個不同日期與 10 檔標的。Action Review 也只有 validated model output 會進入 consensus。人工狀態標籤本身不能繞過實證門檻。
- RESEARCH Supabase 已建立 action_model_configs、action_outcomes、action_model_evaluations。這三張表只允許 service role，保留未來的 7/30/90/180 天 outcome tracking、模型比較與動態權重學習。
- 目前仍維持 Shadow mode。Fundamental scaffold 可由已驗證財報計算研究訊號；Valuation、Momentum、Event、Macro、Risk 的正式模型輸出尚未接線，因此系統刻意顯示 No released action，而不是捏造買賣訊號。
- 真正的「每天學習」需先接入可回溯、含 corporate actions/total return 的行情資料，以及明確的 benchmark / transaction-cost 規則。接入前不得用未驗證結果自動調權重或宣稱模型優化。
- 後續學習迴圈固定為：Signal → Shadow Action → Outcome → 7/30/90/180d Evaluation → Model comparison → versioned weight update → holdout verification → release gate。任何新版本皆可回到先前版本，不直接覆寫正式版本。


### Daily outcome-learning operations

The Cloudflare Worker now has a weekday cron at 23:20 UTC. Each run:
1. snapshots the full 50-company research universe under the current action-model config;
2. stores evidence and model scores before later outcomes are known;
3. evaluates matured 7/30/90/180-day outcomes only from market observations marked both `quality_status=verified` and `rights_status=approved`;
4. compares stock outcomes with the configured benchmark (initial US-stock benchmark: VTI);
5. writes per-model evaluation summaries;
6. may create a **pending** candidate weight configuration only after the benchmark-adjusted evidence gate is met.

Candidate configs never auto-release. An administrator must review evidence and save a new model version. Released mode is separately gated by both validated model status and stored benchmark-adjusted 90-day evidence; a label-only change is rejected server-side.

Admin market JSON import shape:

```json
{
  "rightsStatus": "approved",
  "qualityStatus": "verified",
  "source": "licensed-or-approved-source-name",
  "sourceUrl": "https://source.example/",
  "retrievedAt": "2026-09-29T00:00:00Z",
  "records": [
    {"symbol":"NVDA","sessionDate":"2026-09-28","adjustedClose":123.45,"currency":"USD"},
    {"symbol":"VTI","sessionDate":"2026-09-28","adjustedClose":321.00,"currency":"USD"}
  ]
}
```

If rights are not explicitly approved, imports default to `review_required` and are excluded from outcome learning. Do not mark a source approved until its intended storage and model-evaluation use is permitted.

Build verification now runs tests plus the production build on main-branch code changes. A local container clone was not possible from this chat environment because outbound DNS to github.com is unavailable; therefore GitHub/Cloudflare CI remains the authoritative build check.


## Research comparison workspace v2 — 2026-09-29

The Stocks & ETF research page now uses one shared comparison scope instead of a search box that implicitly replaces the table.

- Select up to eight covered companies / ETFs from the current QuantPath dataset; symbol, company name and Traditional Chinese aliases can narrow the dropdown.
- Selected instruments remain visible as removable chips. Search affects discovery only.
- Fiscal comparison supports a start and end year plus Latest / 3Y / 5Y / All shortcuts. Company tables can show multiple companies across multiple annual periods at once.
- The same scope drives the financial table and chart. Trend charts respect the year range; selected-year bar/scatter views use the ending-year choice.
- Saved research layout v2 stores companies, ETFs, fiscal range, dimensions, chart configuration, benchmark ETF, macro context, watchlist filter and hypothetical ETF amount. A research name is optional; an automatic name is generated when omitted. Legacy v1 layouts are upgraded when restored.
- Benchmark research accepts any covered ETF, but the performance chart only uses market observations marked both verified and rights-approved. Missing or differently denominated series fail closed rather than generating synthetic returns.
- Economic context now includes automatically refreshed BLS CPI year-over-year and unemployment-rate monthly histories plus existing Federal Reserve H.10 currency observations. Other macro dimensions remain dated snapshots until their historical series are connected.
- Broad-market / sector performance data still requires an approved historical market-data source. The interface is ready, but empty approved market history is shown as a data gap rather than filled with unlicensed quotes.

### AI Watch historical prices

The portfolio collection cron at 09:35 UTC (17:35 Taipei) loads the latest 10 completed U.S. trading sessions for the AI Watch catalogue, including the candidates that have yet to be added to a member’s watchlist. The collector skips bars already stored for the same analysis session. The list uses five consecutive sessions through the expected close for the price zone. Backfilled bars are split-adjusted, labeled separately, and stored outside the frozen member journal.

Configure `PORTFOLIO_COLLECTION_DB_KEY` (a server-side key for the member Supabase project) and `PORTFOLIO_MARKET_DATA_TOKEN` (the provider token) as Worker secrets. Set `PORTFOLIO_MARKET_DATA_RIGHTS` to `commercial-display-storage` once the Market Data agreement permits member display and database storage. A run reports missing or rejected bars in the `portfolio_ai_market_history` log without exposing credentials.


## Research workspace readability pass — 2026-09-29

The stock / ETF research page now uses progressive disclosure and a stable research workspace layout:

- Sticky section navigation: Overview → Financials → Charts → Market & macro → ETF → Sources → Saved.
- Compact research-scope builder remains the single source of truth for selected instruments and fiscal range.
- A new Quick Analysis Workspace adds:
  - period-change analyzer (revenue CAGR, net-margin change and operating-cash-flow CAGR);
  - six-field data-coverage checker;
  - category presets for the covered AI-company universe;
  - full selected-financial CSV export;
  - direct links to guided research, news/events, macro research and Today's Actions.
- Saved research is now a compact save/restore bar; saved items are collapsed until requested.
- ETF research uses a comparison table first; detailed risk/source cards are expandable.
- Evidence and AI-readiness records use progressive disclosure with a compact status summary.
- Large comparison tables use sticky headers, a sticky first column and zebra rows for readability.
- Mobile layouts collapse tool grids, save controls and navigation into single-column flows.


## Digital-asset source separation — 2026-09-30

The Digital Assets page now distinguishes three evidence layers instead of showing every missing field as a dash:

1. Protocol / issuer sources: connected for Bitcoin, Ethereum, Circle and Tether.
2. Issuer numeric facts: USDC circulation and reserves are shown from a dated Circle transparency snapshot; Tether remains source-linked until a machine-verifiable numeric snapshot is captured.
3. Market price / 24-hour change / depeg: deliberately blocked until QuantPath has confirmed a market-data provider whose terms permit commercial redistribution to site users.

This is not treated as a technical API outage. Public crypto exchange APIs can have separate commercial-use / redistribution terms. Do not populate member-facing price fields from such an endpoint until the relevant permission is documented.

The official issuer refresh runs every six hours and retains the last verified facts when parsing fails.

## Database split and normalized research warehouse — 2026-09-30

Two Supabase projects have distinct responsibilities:

### quantpath-members
Only user/account state should remain authoritative here:
- auth users / profiles
- memberships
- watchlists and saved research (research_state)
- personal lottery plans / records
- member-owned editorial notes

Legacy shared research_* tables remain temporarily for compatibility, but member-facing shared evidence APIs now read from quantpath-research. Do not add new shared market/fundamental/macro rows to the member database.

### quantpath-research
Shared research facts, evidence, models and ingestion monitoring live here. Tables are grouped by stable prefixes:

- ref_*: source registry and instrument catalog
- fundamental_*: stock annual / quarterly / TTM numeric facts
- fund_*: ETF / trust issuer facts and expense ratios
- macro_*: macro series metadata and observations
- fx_*: official FX reference observations and explicitly derived cross rates
- digital_*: issuer / protocol numeric facts for digital assets
- market_*: licensed/approved price observations only
- lottery_*: official game metadata and draw history
- evidence_*: source-linked filings/news metadata and evidence relationships
- research_model_*, action_*: model runs, classifications, actions and outcome-learning state
- ops_*: ingestion runs and dataset coverage/status

All shared warehouse tables are service-role only with RLS and explicit deny policies for anon/authenticated clients. Browser code does not query these tables directly.

### Current bootstrap counts
At the 2026-09-30 bootstrap:
- instruments: 68
- ETF profiles: 14
- fundamental facts: 7,869 (2,495 annual + 5,060 quarterly + 314 TTM)
- BLS macro observations: 218
- FX observations: 153
- digital issuer facts: 5
- lottery draws: 4,210 across five games
- evidence documents: 123
- filing observations: 72
- attention rows: 100

market_prices intentionally remains empty while commercial display / redistribution rights are not approved. This is a rights gate, not a missing-schema issue.

### Sync loop
The Cloudflare Worker now runs a warehouse sync every day at 10:10 UTC. The weekday 23:20 UTC Action Intelligence job also performs a warehouse sync first, then runs action/outcome learning. Admins can inspect dataset status and trigger an immediate sync under Administration → Data.

The sync is idempotent and upserts by stable natural keys; it records full-sync runs in ops_ingestion_runs and per-dataset readiness in ops_dataset_status.
