# News & events / 新聞與事件

Owner direction: 2026-09-24. This supersedes the proposal to build an administrator annotation/review console. Articles are written with the owner in the conversation and published through the existing GitHub workflow. No separate administrative review step is required. Article publication is not a human model-validation label.

使用者最新決定：文章在對話中撰寫並依指示發布，不另建管理員審閱台。文章發布與模型驗證分開；既有人工標註表保留，但不以標註數阻擋新聞頁或文章發布，不刪資料、不冒充人工標註。

## Delivered structure / 頁面結構
- `/en/news/`, `/zh-hant/news/`: paired public pages with original articles/commentary and official filing observations. English default, source-linked NVIDIA latest3 preview; no invented first article or fabricated author.／雙語公開入口，原創內容与官方申報分開，NVIDIA最多3筆預覽。
- `#news`: member workspace navigation. Effective Research/Pro receive paginated SEC source records from the existing database through `/api/news-events`; Free/demo retain the limited preview. No sales or entitlement changes.／會員來源資料沿用付費資格，未開賣，不改權益。
- Company filter uses server-side issuer relationships; local keyword search explicitly applies to the displayed page.20 records/page. Dates distinguish filing, reported date/period end and first observation.／公司篩選走伺服器，關鍵字只搜本頁；申報日、報告日期/期末、首次觀測分開。
- Public preview is generated during every build from a whitelisted subset. Full feed never enters client/static output. Snapshot updates continue on existing workflows; no new schedule.／每次建置產生有限預覽，不公開完整JSON，不新增重複排程。

## Article publication / 文章發布
`app/news-articles.mjs` is the versioned public article catalog, separate from private member notes and source documents. Each item requires stable slug, status, market/category, published/updated dates, HTTPS source list, and complete English/Traditional Chinese title, summary and sections. Published entries automatically appear at `/LANG/news/SLUG/`, in the news list, reciprocal language links and sitemap. Drafts are excluded. No raw HTML is accepted.

對話稿件完成後，我會依使用者發布指示轉入上述目錄，核對引用與兩語完整度、建置、分支驗收、合併及正式確認；不要求另登入後台審稿。既有自動資料库同步只涵蓋來源與財務快照，不能稱此公開文章目錄已是營運資料庫或文章自動入庫。

## 每日雙語發文與推廣

以台北日計算 10 組不同主題。一組有一個文章代號、同一組原始證據及兩份獨立正文，發布時產生繁中與英文各一個網址。更新舊文另計。有意義的新事實與可延伸的研究問題都可選題，當天證據不足時記錄實際差額。

| 配額 | 內容 | 讀者可核對的重點 |
| --- | --- | --- |
| 3 | 個股與財報 | 營收、毛利、現金流或指引的變化及比較期間 |
| 2 | ETF 與指數 | 曝險、指數規則、費用、配息或分割的差異 |
| 2 | 總經與跨市場 | 公布數值、適用期間及台美日韓的關聯 |
| 2 | 產業與研究方法 | 供應鏈、競爭、風險或可重複的分析方法 |
| 1 | 官方事件日程 | 已確認的日期、時區、待觀測資料及改期來源 |

1. **選題。** 查閱原始公告和已刊文章。用發行人、期別、主題與公告編號去重。為每組定一個讀者會搜尋的問題，例如「006208 分割投票何時結束」及其英文對應。公告日、事件日與本站發布日各自對照。
2. **採編。** 繁中和英文各寫標題、摘要與完整正文，先回答問題，再給具來源的比較、限制和下一次查核項目。引導讀者到同語系新聞、標的或既有研究。公開稿件只使用公開資料。
3. **配圖。** 每組用一張自己做的資料圖、時序或流程圖，或使用權可核對的實拍。圖中標示數字的單位與期別，兩語各寫替代文字。社群預覽以 1200 × 630 為基準，保留手機可讀的文字和邊距。每個主題選用適合其證據的圖形。
4. **驗收發布。** 以 `node scripts/check-editorial-batch.mjs YYYY-MM-DD` 核對當日雙語數量與實際圖片，再跑網站建置與測試。在正式網址確認 200、兩語互連、圖片、canonical、sitemap 及原文來源。發文清單保留文章代號、兩語網址、Git 版本與正式讀回狀態。
5. **推廣和追蹤。** 把當日重點放進新聞、相關個股與 ETF 的閱讀動線。從已正式上線的文章挑 2–3 組製作兩語短文及配圖。社群網域與帳號確認後，使用對應的 `utm_source`、`utm_medium=social` 與 `utm_campaign=qpl-daily-YYYYMMDD`。分別記錄草稿、發布網址和成功回執。每週看非品牌搜尋詞、曝光、點擊和不同推廣來源的進站。

讀者從首頁「最新文章」或新聞頁的「文章」進入 `/zh-hant/news/articles/` 和 `/en/news/articles/`。目錄依發布日排序，每頁 18 篇，可看最新一期或依市場、主題、日期和代號查找。個股與 ETF 頁在「最新消息」標示相關文章篇數，連結自動套用該代號。每篇文章沿用既有中英文網址，分享到站外時使用該篇的正式網址。

每組新文章及投資分析都附有實際圖檔和兩語替代文字。實績圖標示資料期間、來源與單位，判讀圖標示假設和確認條件。既有個股與 ETF 研究補上對應其原文主題的圖。每日 10 組中，進場觀察和市場趨勢各以至少兩組為目標。進場文章列出可驗證的觀察價位、等待情況、分批評估條件與失效情況。趨勢文章比較不同期間或基準，說明結果代表哪個市場或族群。兩類皆把資料日期與文章發布日分開顯示。

## Source and model limits / 資料與模型限制
SEC filings are official observations, not complete media coverage. General issuer-news collection and social APIs remain unconnected pending verified retention/display rights. No automatic copyright scraping or paid connector. Source categories are not AI sentiment; no member alerts or external sends are enabled. Future internal rule alerts can follow real newly observed events; backfills must never trigger them. Formal AI still requires independent validation; writing or publishing articles does not satisfy this evidence requirement.

官方申報不當全市場新聞或聲量。一般新聞／社群仍待使用權與接入驗證，無付費轉接器、無會員或外部訊息。回補不發新事件警示；正式AI須另有實測，不以文章數替代驗證。

## Acceptance / 驗收
Paired SSR pages, route-preserving language links, actual source URLs, guest/Free/expired/API isolation,20+1 pagination, unknown filters rejected, empty-result recovery, readable mobile layout and no new admin review screen. Retain the existing three membership tiers and public financial preview scope.
