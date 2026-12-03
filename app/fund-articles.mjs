import {ETFS} from './etf-catalog.mjs';

const issuerSources = new Map(ETFS.map(fund => [fund.symbol, fund.url]));
const qqqSource = 'https://www.invesco.com/us/en/financial-products/etfs/invesco-qqq-trust-series-1.html';

function issuer(symbol, provider, providerZh = provider) {
  return {
    label: `${provider} ${symbol} · fund information and documents`,
    labelZh: `${providerZh} ${symbol} · 基金資訊與文件`,
    url: symbol === 'QQQ' ? qqqSource : issuerSources.get(symbol),
  };
}

export default [
  {
    symbol: 'IVV',
    sources: [issuer('IVV', 'iShares'), issuer('VTI', 'Vanguard')],
    en: {
      title: 'What IVV holds and how it differs from a total U.S. market ETF',
      summary: 'Understand the S&P 500 exposure, the 0.03% expense ratio and how to measure overlap with VTI.',
      sections: [
        ['Large U.S. companies drive the fund', 'IVV seeks to track the S&P 500. Its largest companies carry the most weight, so a fund spanning many industries can still be sensitive to a small group of large issuers. U.S. mid- and small-cap shares receive broader representation in total-market funds.'],
        ['The published fee is one component of cost', 'iShares states a 0.03% expense ratio. Investors who trade shares can also incur the bid–ask spread, brokerage charges or currency conversion costs. A Taiwan-dollar investor experiences both the USD fund return and the change in the USD/TWD exchange rate.'],
        ['Read the weights before comparing IVV and VTI', 'Use holdings from the same date and compare the weight of the largest shared companies. If comparing performance, use reinvested distributions for both, choose NAV or market-price returns consistently and convert both series into the same currency.'],
      ],
    },
    'zh-hant': {
      title: 'IVV 投資什麼？與全美股市 ETF 的差異',
      summary: '掌握標普 500 的大型股曝險、0.03% 費用率，以及如何核對與 VTI 的持股重疊。',
      sections: [
        ['美國大型企業主導基金表現', 'IVV 追蹤標普 500 指數。市值較大的公司權重較高，因此即使基金橫跨多個產業，少數大型企業仍能明顯影響整體表現。全市場基金通常涵蓋更多美國中型股及小型股。'],
        ['費用率是成本的一部分', 'iShares 列示費用率為 0.03%。交易時還可能產生買賣價差、券商手續費或換匯成本。以新台幣衡量投資成果時，美元計價的基金報酬與美元兌台幣匯率都會影響結果。'],
        ['比較 IVV 與 VTI 時，先看持股權重', '以同一天的持股清單比對兩檔基金主要重疊公司的權重。比較績效時，兩邊都納入配息再投入，並統一採淨值或市價報酬，以及同一種計價幣別。'],
      ],
    },
  },
  {
    symbol: 'ITOT',
    sources: [issuer('ITOT', 'iShares'), issuer('IVV', 'iShares'), issuer('VTI', 'Vanguard')],
    en: {
      title: 'ITOT explained: what a broad U.S. stock-market fund actually adds',
      summary: 'See how ITOT includes smaller companies while retaining large-cap exposure, and how to compare it with IVV and VTI.',
      sections: [
        ['The S&P Total Market Index reaches beyond large caps', 'ITOT follows an index covering U.S. companies across market sizes. It adds mid- and small-cap exposure to the larger companies many investors already own through IVV. Capitalization weighting keeps the largest companies influential even when the fund adds many additional names.'],
        ['A 0.03% fee and a wider range of stocks', 'The issuer lists a 0.03% expense ratio. Smaller stocks can react more sharply to tightening credit or weak demand, while large companies can still dominate the aggregate result. The number of holdings alone gives little information about how much each of these exposures contributes.'],
        ['Compare the weight of smaller firms and the index rules', 'Check the same-date market-cap breakdown and top holdings of ITOT, VTI and IVV. ITOT and VTI use different index providers, so verify their eligibility and rebalancing rules before attributing a return gap to expenses. Use the same currency, dates and distribution treatment.'],
      ],
    },
    'zh-hant': {
      title: 'ITOT 是什麼？全美股市 ETF 增加了哪些曝險',
      summary: '了解 ITOT 如何納入中小型股、保留大型股曝險，以及它與 IVV、VTI 的比較重點。',
      sections: [
        ['標普全市場指數納入不同市值的美股', 'ITOT 追蹤橫跨不同市值規模的美股指數。相較於 IVV，ITOT 在原有大型企業之外增加中型股與小型股。持股檔數增加後，市值加權仍讓最大的公司對基金表現有較高影響力。'],
        ['0.03% 費用率與中小型股波動', '發行機構列示費用率為 0.03%。遇到融資條件收緊或需求轉弱時，小型股可能波動較大。同時，大型股仍可能主導整檔基金表現。看持股檔數難以判斷這兩類曝險各有多大。'],
        ['比較市值分布與指數規則', '用同一天的資料檢查 ITOT、VTI 與 IVV 的市值分布及前幾大持股。ITOT 與 VTI 使用不同指數提供者，可一併比較納入條件與定期調整規則。績效也要統一日期、幣別和配息計法。'],
      ],
    },
  },
  {
    symbol: 'IXUS',
    sources: [issuer('IXUS', 'iShares'), issuer('EWJ', 'iShares'), issuer('EZU', 'iShares')],
    en: {
      title: 'IXUS explained: what international stocks outside the U.S. include',
      summary: 'Separate non-U.S. equity exposure, underlying currencies and overlap with regional funds.',
      sections: [
        ['Developed and emerging markets in one fund', 'IXUS follows the MSCI ACWI ex USA IMI Index. It holds large-, mid- and small-cap equities in developed and emerging markets outside the U.S. This includes the regions covered by many single-country and eurozone funds, at weights determined by the broader benchmark.'],
        ['The USD listing and the underlying currencies are separate', 'iShares lists a 0.07% expense ratio. The shares trade in USD, while the value of the underlying stocks also reflects their local markets and currencies. For a Taiwan-dollar investor, USD/TWD conversion adds another step when calculating the value in TWD.'],
        ['Check regional overlap and align net return measures', 'Compare Japan and eurozone weights before adding EWJ or EZU alongside IXUS. When comparing the fund with its benchmark, check the currency, the index’s net-dividend convention and the fund’s distribution method. Keep the date range and return basis consistent.'],
      ],
    },
    'zh-hant': {
      title: 'IXUS 是什麼？美國以外的股票包含哪些市場',
      summary: '分清海外股票曝險、底層資產幣別，以及和單一國家或區域 ETF 的重疊。',
      sections: [
        ['一檔基金納入成熟與新興市場', 'IXUS 追蹤 MSCI ACWI ex USA IMI 指數，持有美國以外成熟市場及新興市場的大型、中型及小型股票。日本及歐元區等市場本來就可能出現在基金中，權重由整體指數決定。'],
        ['美元交易與成分股貨幣是兩件事', 'iShares 列示費用率為 0.07%。基金以美元交易，底層股票仍受當地市場及貨幣的變動影響。以台幣衡量投資時，還要算進美元兌台幣換算。'],
        ['核對區域權重與報酬口徑', '若同時持有 EWJ 或 EZU，先核對 IXUS 既有的日本或歐元區權重。以基金比較指數時，查清幣別、指數採用的淨股息口徑及基金配息處理方式，再對齊期間及報酬基準。'],
      ],
    },
  },
  {
    symbol: 'QQQM',
    sources: [issuer('QQQM', 'Invesco'), issuer('QQQ', 'Invesco')],
    en: {
      title: 'QQQM vs QQQ: same Nasdaq-100 exposure, different fund costs',
      summary: 'Compare the Nasdaq-100 scope, documented fees and trading costs for the two Invesco funds.',
      sections: [
        ['The Nasdaq-100 drives both funds', 'QQQM tracks the Nasdaq-100, a benchmark of large nonfinancial companies listed on Nasdaq. It includes businesses in technology, communications, consumer industries and other sectors. Several very large companies can dominate even when the fund holds names across different industries.'],
        ['Compare ongoing fees and execution costs separately', 'Invesco lists total expense ratios of 0.15% for QQQM and 0.18% for QQQ. This difference concerns ongoing fund expenses. For actual trades, also compare bid–ask spreads, available liquidity around the intended order size and any brokerage or FX charges.'],
        ['Common holdings matter more than two ticker symbols', 'Check index and fund holdings with the same as-of date. Since QQQ and QQQM target the same index, holding both largely repeats the exposure. Compare tracking differences using the same inception-compatible time span, currency and total-return convention.'],
      ],
    },
    'zh-hant': {
      title: 'QQQM 與 QQQ 有何不同？同追納斯達克 100 的費用比較',
      summary: '兩檔 Invesco 基金同追一個指數，理解成分股範圍、公開費用率及交易成本。',
      sections: [
        ['納斯達克 100 決定兩檔基金的主要曝險', 'QQQM 追蹤 Nasdaq-100 指數，涵蓋在納斯達克掛牌的大型非金融公司。成分股橫跨科技、通訊、消費等產業，少數超大型公司仍可能大幅左右基金表現。'],
        ['持有費用與成交成本分開算', 'Invesco 列示 QQQM 總費用率為 0.15%，QQQ 為 0.18%。這是基金持有期間的費用差距。交易當時的買賣價差、委託規模可取得的流動性，以及券商和換匯成本，也會影響實際支出。'],
        ['用同一天的持股確認曝險是否重複', 'QQQ 與 QQQM 追蹤相同指數，同時持有通常會重複主要曝險。要比較追蹤差異，請使用兩者都已成立的共同期間、同一幣別及配息再投入的總報酬口徑。'],
      ],
    },
  },
  {
    symbol: 'SMH',
    sources: [issuer('SMH', 'VanEck'), issuer('QQQ', 'Invesco')],
    en: {
      title: 'SMH semiconductor ETF: where concentration and country risk show up',
      summary: 'See what the semiconductor index holds and how to distinguish industry and supply-chain exposure.',
      sections: [
        ['Semiconductor businesses and equipment makers', 'The U.S.-listed SMH follows the MVIS US Listed Semiconductor 25 Index. It covers companies involved in semiconductor production and equipment and can hold U.S.-listed foreign companies. Country of listing, incorporation and key production sites can give different answers about exposure.'],
        ['An industry cycle matters alongside the 0.35% fee', 'VanEck lists a 0.35% total expense ratio for the U.S. fund. A concentrated industry can react to inventory cycles, shifts in fabrication or equipment spending, and restrictions on exports. These forces can affect both the chip companies and the suppliers serving them.'],
        ['Measure issuer overlap, then trace the supply chain', 'Compare dated top holdings with QQQ or other funds already held. Then distinguish chip design, manufacturing and equipment when assessing material business risks. If researching another product using the SMH ticker, confirm exchange and ISIN because the U.S. fund has a separate mandate from similarly named foreign listings.'],
      ],
    },
    'zh-hant': {
      title: 'SMH 半導體 ETF：產業集中與國別風險從哪裡來',
      summary: '了解半導體指數涵蓋的業務，並核對同一家公司、供應鏈及營運地區的曝險。',
      sections: [
        ['成分股涵蓋半導體生產與設備', '在美國掛牌的 SMH 追蹤 MVIS US Listed Semiconductor 25 Index，涵蓋從事半導體生產及設備的公司，也可能持有在美掛牌的海外公司。掛牌國、註冊國與主要生產地反映的是不同層次的曝險。'],
        ['0.35% 費用之外，還要留意產業循環', 'VanEck 公布美國版基金的總費用率為 0.35%。產業集中使基金較容易受庫存循環、晶圓廠與設備支出變動，以及出口限制影響。這些因素也可能同時影響晶片公司及其設備供應商。'],
        ['先核對持股重疊，再看供應鏈位置', '以同一天的主要持股核對 SMH 和 QQQ 等既有基金的重疊，再區分晶片設計、製造及設備商所面臨的營運因素。若不同交易所出現同名或同代號商品，請比對掛牌市場、ISIN 與指數。'],
      ],
    },
  },
  {
    symbol: 'CIBR',
    sources: [issuer('CIBR', 'First Trust'), {label: 'First Trust · current CIBR holdings', labelZh: 'First Trust · CIBR 公開持股', url: 'https://www.ftportfolios.com/Retail/Etf/EtfHoldings.aspx?Ticker=CIBR'}],
    en: {
      title: 'CIBR cybersecurity ETF: what is in its theme and how to test overlap',
      summary: 'Learn which businesses qualify for the fund and how to check concentration, fee and trading data.',
      sections: [
        ['The index can include technology and industrial companies', 'CIBR seeks to track the Nasdaq CTA Cybersecurity Index. The index covers businesses involved in digital protection, from implementing secure networks to managing security protocols. Some constituents also earn revenue from other businesses, so a holding’s full weight cannot be read as pure cybersecurity revenue.'],
        ['The issuer lists 0.58% total expenses', 'First Trust publishes a total expense ratio of 0.58% and describes management-fee breakpoints at certain asset levels. The portfolio can still be sensitive to concentration in leading vendors, security spending cycles and valuation changes. Index weighting rules apply at index review points and portfolio weights can move between them.'],
        ['Check dated weights and the source of each company’s revenue', 'Use First Trust’s holdings list to compare the largest positions alongside funds already owned, including broad technology ETFs. For a closer look, read the issuers’ segment reporting to see whether cybersecurity contributes a substantial share of revenue. Compare bid–ask spread and expense disclosures using the same date and definitions.'],
      ],
    },
    'zh-hant': {
      title: 'CIBR 資安 ETF：持有什麼公司，如何檢查重疊',
      summary: '看懂資安主題指數如何選股，再核對前幾大持股、費用及交易成本。',
      sections: [
        ['成分股可來自科技業及工業', 'CIBR 追蹤 Nasdaq CTA Cybersecurity Index，涵蓋提供網路防護、導入安全措施或管理安全協定的公司。部分成分股也經營其他業務，所以單一公司的持股權重無法直接當作資安營收占比。'],
        ['發行機構列示總費用率 0.58%', 'First Trust 公布總費用率為 0.58%，並說明管理費在特定基金規模下採分級。基金仍可能受主要資安廠商集中、企業資安支出循環及估值變化影響。成分股權重也會在指數兩次調整之間變動。'],
        ['用持股清單和公司分部財報交叉確認', '以 First Trust 公布的同日持股比對既有科技型 ETF，看看前幾大部位是否重複。想知道成分股的實際資安營收曝險，可進一步查閱個別公司的分部財報。評估費用與買賣價差時，採用相同日期及定義。'],
      ],
    },
  },
  {
    symbol: '0050',
    sources: [issuer('0050', 'Yuanta', '元大投信'), issuer('006208', 'Fubon', '富邦投信')],
    en: {
      title: 'Taiwan ETF 0050 explained: Taiwan 50 exposure, costs and concentration',
      summary: 'See why a 50-company benchmark can concentrate in its largest stocks and how to compare 0050 with 006208.',
      sections: [
        ['The benchmark emphasizes large Taiwan-listed companies', 'Yuanta’s 0050 tracks the FTSE TWSE Taiwan 50 Index. It follows large Taiwan-listed companies using market-value weights, so a major component such as TSMC can account for a large portion of exposure. Check the latest holding weights when assessing semiconductor concentration.'],
        ['Read tiered fees and total costs separately', 'Yuanta provides asset-size tiers for management and custody fees. The fee shown for one tier applies to that portion of fund assets. For a complete historical cost comparison, check the audited period’s expense ratio and separately consider trading spreads and other costs you incur.'],
        ['Use the same dates to compare 0050 and 006208', 'Both funds target the Taiwan 50 Index. Compare them on the same fee year, the gap between fund NAV total return and index return, and the bid–ask spread you see during trading. Adjust price histories for splits and account for distribution reinvestment if comparing longer periods.'],
      ],
    },
    'zh-hant': {
      title: '0050 是什麼？臺灣 50 曝險、費用與台積電集中度',
      summary: '看懂 50 檔成分股為何仍可能集中於少數大型公司，以及 0050 和 006208 怎麼比。',
      sections: [
        ['追蹤臺灣大型上市公司', '元大 0050 追蹤 FTSE TWSE 臺灣 50 指數。市值加權之下，像台積電這樣的大型成分股可能占相當高的權重。要評估半導體產業曝險，應以發行機構最新公布的持股權重核對。'],
        ['分級費率與實際總費用分開看', '元大依基金規模分級列出經理費及保管費，各級距適用於對應的資產部分。要比較歷史總成本，可查看同一年度的實際費用率，再另外核對自己交易時承擔的價差及費用。'],
        ['0050 和 006208 採用相同的比較期間', '兩檔基金都追蹤臺灣 50 指數。比較時對齊費用的會計年度，核對基金淨值總報酬與指數表現的差距，再觀察交易時的買賣價差。若用多年市價序列，記得調整分割並計入配息再投入。'],
      ],
    },
  },
  {
    symbol: '006208',
    sources: [issuer('006208', 'Fubon', '富邦投信'), {label: 'Fubon · historical annual expense ratios', labelZh: '富邦投信 · 近五年度實際費用率', url: 'https://www.fubon.com/asset-management/FiveYear?Fd=40'}, issuer('0050', 'Yuanta', '元大投信')],
    en: {
      title: '006208 Fubon Taiwan 50 ETF: how to compare costs and tracking with 0050',
      summary: 'Both ETFs follow Taiwan 50. Compare the same periods, expense measures, distributions and market spreads.',
      sections: [
        ['The same index can create similar concentration', 'Fubon’s 006208 seeks to replicate Taiwan 50 Index performance. It gives exposure to large Taiwan-listed companies and can carry sizeable weights in its largest issuers. Holding 0050 alongside it mainly repeats the benchmark, even though the funds have different managers.'],
        ['Check fee tiers and the observed annual expense ratio', 'Fubon uses tiered management and custody fees and publishes historical annual expense ratios separately. The latest annual accounting period and the current fee schedule describe different measurements. Read both definitions before comparing two funds, especially after either issuer changes fee tiers.'],
        ['Compare net asset value and what investors pay to trade', 'A fund can trade above or below NAV. Compare tracking using NAV total returns with distributions reinvested, then separately compare exchange spreads, premiums or discounts and brokerage costs. Use the same date range and account for any unit split before comparing market prices.'],
      ],
    },
    'zh-hant': {
      title: '006208 富邦台 50：怎麼和 0050 比成本與追蹤差距',
      summary: '兩檔同追臺灣 50，應對齊期間與費用口徑，並分開檢查配息和市場價差。',
      sections: [
        ['相同指數帶來相近的集中度', '富邦 006208 以複製臺灣 50 指數的表現為目標，持有大型台灣上市公司。基金對前幾大成分股的曝險可能很高。即使投信不同，同時持有 006208 與 0050 通常仍會重複主要指數曝險。'],
        ['同時查看級距費率與年度實際費用率', '富邦採分級經理費與保管費，也另行揭露歷年實際費用率。最新費率表與最近一個會計年度的實際費用率是不同口徑。任一投信調整級距後，比較兩檔基金前更需要核對生效日與年度。'],
        ['基金淨值與交易成交成本各自比較', '市價可能高於或低於淨值。先用含配息再投入的淨值總報酬比較指數追蹤，再核對成交價差、折溢價及券商手續費。比較歷史市價前，對齊日期並處理可能發生的單位分割。'],
      ],
    },
  },
  {
    symbol: 'EWJ',
    sources: [issuer('EWJ', 'iShares'), issuer('IXUS', 'iShares')],
    en: {
      title: 'EWJ Japan ETF: Japanese equities, yen exposure and comparison checks',
      summary: 'Understand how Japan’s equity market and the yen can each affect the dollar-traded fund.',
      sections: [
        ['Large and mid-sized Japanese companies', 'EWJ follows the MSCI Japan Index, which represents large- and mid-cap stocks in Japan. Look at sector and top holding weights to see where the fund is exposed to local demand and internationally oriented companies. Even within Japan, businesses can earn a large share of sales overseas.'],
        ['A U.S. trading line still carries yen exposure', 'iShares lists a 0.49% expense ratio. Changes in Japanese share prices and JPY/USD can both move the USD investment value. Yen moves can also affect exporters’ operations in different ways. Separate these channels when interpreting fund performance.'],
        ['Compare EWJ with the Japan already in IXUS', 'Check dated Japan exposure and leading issuers before adding a single-country fund to a wider international portfolio. Compare local-currency and USD index returns to understand the role of translation. For a hedged comparator, check its hedge method and costs as well as fund fees.'],
      ],
    },
    'zh-hant': {
      title: 'EWJ 日本 ETF：日本股市、日圓曝險與比較重點',
      summary: '看懂日本股票與日圓如何分別影響這檔在美國以美元交易的基金。',
      sections: [
        ['以日本大型及中型企業為主', 'EWJ 追蹤以日本大型股及中型股為主的 MSCI Japan 指數。可從產業權重與主要持股了解基金對日本內需及跨國企業的曝險。總部位於日本的公司也可能有大量收入來自海外。'],
        ['美元交易仍有日圓曝險', 'iShares 列示費用率為 0.49%。日本股票價格與日圓兌美元匯率都會影響以美元衡量的基金價值。日圓也可能透過企業收入與成本影響營運，解讀績效時可將兩種影響分開看。'],
        ['先查 IXUS 已含多少日本股票', '廣泛的海外股票基金可能已持有相同日本公司。用同一天的資料比對日本權重及主要持股，再透過日圓與美元計價的指數結果理解換算差異。若參考有避險的基金，也要核對其避險方法與費用。'],
      ],
    },
  },
  {
    symbol: 'EZU',
    sources: [issuer('EZU', 'iShares'), issuer('IXUS', 'iShares')],
    en: {
      title: 'EZU eurozone ETF: which European markets does it cover?',
      summary: 'Distinguish eurozone equity exposure from broad Europe and account for currency, country and sector weights.',
      sections: [
        ['Euro-area companies define the benchmark', 'EZU follows the MSCI EMU Index, which covers large and mid-sized companies in developed markets in the European Monetary Union. Markets outside that union, such as the U.K. and Switzerland, are outside this benchmark. Use its country and sector breakdown to identify the exposures that carry the most weight.'],
        ['Fees and exchange rates both affect a USD investor’s result', 'iShares lists a 0.50% expense ratio. Moves in the euro and changes in local equity valuations can each influence USD results. Regional bank earnings and interest-rate expectations can matter in addition to the earnings of global industrial or consumer companies.'],
        ['Check what a Europe or international comparator includes', 'Compare the same-date country and sector weights against a broad Europe fund or IXUS before treating the funds as substitutes. Use the same currency and dividend convention for performance comparisons. Be clear about the difference between where a company is classified and where it earns revenue.'],
      ],
    },
    'zh-hant': {
      title: 'EZU 歐元區 ETF：涵蓋哪些歐洲市場？',
      summary: '分清歐元區與整體歐洲的差異，並核對幣別、國別與產業權重。',
      sections: [
        ['指數以歐洲經濟暨貨幣聯盟為範圍', 'EZU 追蹤 MSCI EMU 指數，納入歐洲經濟暨貨幣聯盟成熟市場的大中型公司。英國、瑞士等市場位於此指數範圍之外。可透過各國及產業權重判斷哪些市場對基金影響最大。'],
        ['以美元衡量時，費用與匯率都會影響結果', 'iShares 列示費用率為 0.50%。歐元與當地股票估值的變動都可能影響美元計價結果。解讀區域表現時，可同時關注銀行獲利、利率預期，以及跨國工業和消費企業的營運。'],
        ['比較前先確認另一檔基金涵蓋哪些國家', '將 EZU 與泛歐洲基金或 IXUS 比較時，先核對同一日期的國別與產業權重。比較績效時使用相同幣別與股息計法，並區分指數對公司歸屬國的分類與企業實際收入來源。'],
      ],
    },
  },
  {
    symbol: 'VTI',
    sources: [issuer('VTI', 'Vanguard'), {label: 'Vanguard · July 2026 fund-name supplement', labelZh: 'Vanguard · 2026 年 7 月基金更名補充文件', url: 'https://personal1.vanguard.com/pub/Pdf/sai040.pdf'}, issuer('ITOT', 'iShares')],
    en: {
      title: 'VTI explained: total U.S. stock-market exposure and the benchmark name',
      summary: 'Understand what VTI adds beyond the S&P 500 and what Vanguard’s Morningstar name change means for comparisons.',
      sections: [
        ['A capitalization-weighted portfolio across U.S. market sizes', 'Vanguard’s issuer page identifies the benchmark as the Morningstar US Total Market Index. The fund uses index sampling to cover large-, mid- and small-cap stocks across growth and value styles. Vanguard’s July 2026 supplement says the fund naming change kept its investment objective and strategies in place.'],
        ['0.03% in expenses, plus trading and currency effects', 'Vanguard lists a 0.03% expense ratio. The fund remains exposed to U.S. stock market losses, and its largest holdings can still dominate portfolio changes. An investor measuring wealth in TWD also encounters USD/TWD fluctuations and any currency conversion cost.'],
        ['Use the right benchmark for each comparison', 'Compare VTI with IVV to identify the added mid- and small-cap weight, or compare it with ITOT to examine index differences. When downloading older data, look for the CRSP naming in historical documents and verify benchmark identity, holding dates and dividend treatment before joining series.'],
      ],
    },
    'zh-hant': {
      title: 'VTI 是什麼？全美股市曝險與 Morningstar 指數名稱',
      summary: '了解 VTI 比標普 500 多涵蓋哪些股票，以及 Vanguard 更名對資料比較的影響。',
      sections: [
        ['市值加權涵蓋大、中、小型美股', 'Vanguard 官網列示 VTI 追蹤 Morningstar US Total Market Index。基金以指數抽樣涵蓋大、中、小型股票，並包含成長型與價值型股票。Vanguard 在 2026 年 7 月補充文件說明，基金更名時維持原有投資目標與策略。'],
        ['0.03% 費用之外，還有交易及匯率影響', 'Vanguard 列示費用率為 0.03%。基金仍承擔美國股市下跌風險，規模最大的持股也可能主導整體波動。若以台幣衡量資產，還會受到美元兌台幣匯率及換匯費用影響。'],
        ['依比較目的選對參考指數', '和 IVV 比，可核對新增的中小型股權重。和 ITOT 比，可檢查兩種全市場指數的編製差異。舊資料可能仍使用 CRSP 名稱，合併序列前應確認指數身分、持股資料日期和配息口徑。'],
      ],
    },
  },
  {
    symbol: 'SGOV',
    sources: [issuer('SGOV', 'iShares'), issuer('BND', 'Vanguard')],
    en: {
      title: 'SGOV Treasury bill ETF: maturity, SEC yield and what the price shows',
      summary: 'Read an ultra-short Treasury fund by its maturity range, income measure and costs.',
      sections: [
        ['The portfolio holds U.S. Treasury bills close to maturity', 'SGOV tracks the ICE 0-3 Month US Treasury Securities Index. Very short maturities limit price sensitivity to interest-rate changes relative to longer bond funds. As bills mature, replacement yields influence the fund’s future income.'],
        ['The 30-day SEC yield is a dated income measure', 'iShares lists a 0.09% expense ratio. The 30-day SEC yield annualizes a standardized measure of recent net investment income. It can reset as rates change and differs from the cash distribution paid over the previous year. Trading spreads or currency costs can matter for short holding periods.'],
        ['Include distributions when reading market prices', 'Check ex-distribution dates when interpreting a sharp one-day drop in the quoted price. Compare NAV total return after accounting for distributions, and use the same date when comparing with a Treasury bill or another fund. BND adds meaningful duration and credit exposure, so the two solve different comparison questions.'],
      ],
    },
    'zh-hant': {
      title: 'SGOV 超短債 ETF：到期日、SEC 殖利率與價格怎麼看',
      summary: '用持有債券的期限、收益指標和交易成本，理解以美國短期國庫券為主的 SGOV。',
      sections: [
        ['主要持有接近到期的美國國庫券', 'SGOV 追蹤 ICE 0-3 Month US Treasury Securities Index。成分券到期很短，因此相較長天期債券基金，價格對利率變動較不敏感。國庫券到期後以新券替換，新券利率則會影響未來基金收益。'],
        ['30 日 SEC 殖利率有自己的觀測日期', 'iShares 列示費用率為 0.09%。30 日 SEC 殖利率依標準化方式將近期淨投資收益年化，會隨利率改變，跟過去一年實際發放的配息不同。短期持有時，成交價差與換匯費用也可能占較高比重。'],
        ['判讀市價時要納入配息', '市價單日下滑時，先核對是否為除息日。比較 SGOV 與其他基金或國庫券時，對齊觀測日期並將配息納入淨值總報酬。BND 的存續期間與信用曝險明顯不同，兩者回答的是不同的資金配置問題。'],
      ],
    },
  },
  {
    symbol: 'BND',
    sources: [issuer('BND', 'Vanguard'), issuer('SGOV', 'iShares')],
    en: {
      title: 'BND bond ETF: duration, credit mix and how to compare its yield',
      summary: 'Understand how a broad investment-grade U.S. bond portfolio reacts to rates and credit conditions.',
      sections: [
        ['The index covers multiple types of investment-grade debt', 'BND follows the Bloomberg U.S. Aggregate Float Adjusted Index. Its diversified taxable bond exposure includes U.S. Treasuries, investment-grade corporate bonds and securitized debt such as mortgage-backed securities. Vanguard uses sampling to approximate the overall bond index’s characteristics.'],
        ['Interest-rate moves and credit spreads can move the NAV', 'BND has intermediate duration. If yields rise, its existing fixed-rate securities generally lose market value, and shifts in corporate credit spreads can add to the effect. Mortgage prepayments can also change the timing of cash flows. Check the prospectus for the applicable fee and the fact sheet for current portfolio statistics.'],
        ['Compare duration, credit and the same type of yield', 'For a comparison with SGOV, inspect effective duration, maturity mix and credit distribution before looking at yield. Match the dates and definitions of any SEC yield figures and separate those snapshots from realized returns. Use reinvested distributions and a common currency for historical return comparisons.'],
      ],
    },
    'zh-hant': {
      title: 'BND 債券 ETF：存續期間、信用組合與殖利率怎麼比',
      summary: '了解美國投資等級綜合債券如何受利率、信用利差與房貸提前償還影響。',
      sections: [
        ['涵蓋數種投資等級債券', 'BND 追蹤 Bloomberg U.S. Aggregate Float Adjusted Index，組合涵蓋美國公債、投資等級公司債，以及房貸抵押證券等證券化債務。Vanguard 採用抽樣方式，使組合特徵接近整體債券指數。'],
        ['利率與信用利差影響淨值', 'BND 的存續期間屬於中期。殖利率上升時，既有固定利率債券的市價通常會下跌，信用利差變動也可能影響公司債。房貸提前償還則會改變現金流時間。費用以公開說明書為準，最新存續期間及持債組成則查看基金資料表。'],
        ['用一致口徑核對存續期間及收益', '比較 BND 與 SGOV 時，先核對有效存續期間、到期分布與信用評級，再看殖利率。比較 SEC 殖利率採用同日同定義，並與已實現的總報酬分開。歷史績效則統一幣別並納入配息再投入。'],
      ],
    },
  },
  {
    symbol: 'IAU',
    sources: [issuer('IAU', 'iShares')],
    en: {
      title: 'IAU gold trust: bullion exposure, sponsor fee and TWD results',
      summary: 'Understand the physical gold exposure and how the sponsor fee and USD/TWD affect comparisons.',
      sections: [
        ['The trust holds physical gold bullion', 'IAU is the iShares Gold Trust. It seeks to follow the price of gold bullion and references the LBMA Gold Price. The economic exposure comes from the bullion held by the trust and its value in USD. Gold itself produces no operating earnings or bond coupon.'],
        ['Use the sponsor fee and market-price spread in cost checks', 'iShares discloses a 0.25% annual sponsor fee. Over time, expenses can reduce the amount of gold represented by each share. Also check the quoted spread and any premium or discount to NAV when comparing what it costs to trade the trust.'],
        ['Convert each gold comparison to the same currency and unit', 'For a Taiwan-dollar comparison, combine the USD gold-related move with the exchange-rate effect over the same dates. When comparing with physical gold, align currency and units and account for dealer spreads and any custody charges. A gold-mining fund adds company operating and equity market exposure.'],
      ],
    },
    'zh-hant': {
      title: 'IAU 黃金信託：實體黃金曝險、信託費用與台幣報酬',
      summary: '看懂 IAU 持有的實體黃金，以及信託費用和美元兌台幣如何影響比較。',
      sections: [
        ['信託所持資產是實體金條', 'IAU 是 iShares Gold Trust，以反映金條價格表現為目標，並以 LBMA Gold Price 為參考。曝險來自信託持有的實體黃金與美元估值。黃金本身不產生企業營業獲利或債券票息。'],
        ['將信託費用與成交價差分開列入', 'iShares 公布年度贊助人費用為 0.25%。信託支付費用後，每單位可代表的黃金數量可能隨時間減少。若要比較交易成本，也應核對買賣價差及市價相對淨值的折溢價。'],
        ['同時對齊幣別、日期與黃金重量', '以台幣核算時，將美元黃金價格變動和同期匯率變動一起計入。對比實體黃金時，還要統一幣別及重量單位，並計入銀行或金商價差及保管費。金礦股基金則另有企業營運與股市風險。'],
      ],
    },
  },
  {
    symbol: 'QQQ',
    sources: [issuer('QQQ', 'Invesco'), issuer('QQQM', 'Invesco'), {label: 'Invesco · December 2025 QQQ structure update', labelZh: 'Invesco · 2025 年 12 月 QQQ 結構變動', url: 'https://www.invesco.com/qqq-etf/en/market-outlook/whats-new-about-qqq.html'}],
    en: {
      title: 'QQQ Nasdaq-100 ETF: holdings, updated fee and how to compare QQQM',
      summary: 'See what the index covers, why older articles show a different fee and how to compare costs.',
      sections: [
        ['A Nasdaq listing and nonfinancial classification determine eligibility', 'QQQ tracks the Nasdaq-100 Index of large nonfinancial companies listed on Nasdaq, including eligible U.S. and international issuers. Its large-company weights can create substantial overlap with broad U.S. stock ETFs. Smaller Nasdaq securities and financial companies fall outside the core benchmark exposure.'],
        ['The issuer now lists a 0.18% expense ratio', 'After the December 2025 reclassification, Invesco updated QQQ’s expense ratio from 0.20% to 0.18% while retaining its index exposure. When reviewing an older document, check its date and look up the latest product disclosure before using its fee in a comparison.'],
        ['Measure QQQ and QQQM using the same dates and order size', 'QQQM also tracks the Nasdaq-100 and has a disclosed total expense ratio of 0.15%. Compare trading spread and liquidity at the size and time you plan to measure. For longer holding periods, compare NAV total returns with distributions reinvested and an identical period covering both funds.'],
      ],
    },
    'zh-hant': {
      title: 'QQQ 納斯達克 100 ETF：持股、更新後費用與 QQQM 比較',
      summary: '了解指數的納入範圍、舊資料的費用率為何不同，以及比較兩檔基金該看什麼。',
      sections: [
        ['納斯達克掛牌與非金融產業是主要資格', 'QQQ 追蹤納斯達克 100 指數，納入符合資格、在納斯達克掛牌的大型非金融公司，成分股可包含美國與海外企業。大型股比重使部分持股與廣泛美股 ETF 重疊，較小型的納斯達克股票與金融公司則不在核心指數曝險。'],
        ['現行公開費用率為 0.18%', 'Invesco 在 2025 年 12 月調整 QQQ 基金結構，費用率由 0.20% 降至 0.18%，維持原指數曝險。引用舊資料前，先核對文件日期，並以最新產品說明的費用口徑為準。'],
        ['用同期間與同委託規模比較 QQQM', 'QQQM 同樣追蹤納斯達克 100，公開總費用率為 0.15%。比較交易成本時，可核對相同交易時段與委託規模下的價差和流動性。比較較長期間的基金績效時，使用兩檔共同期間及含配息再投入的淨值總報酬。'],
      ],
    },
  },
];
