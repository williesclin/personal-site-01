export const topicResearchGuides = [
 {
  id:'biotech-etf-comparison', category:'investing', market:'US-listed', updated:'2026-12-05', status:'published', version:1,
  en:{
   title:'XBI vs IBB: how to compare two biotech ETFs',
   summary:'Compare their index rules, holdings and concentration using the issuers’ disclosures.',
   sections:[
    ['Start with the benchmark','XBI tracks the S&P Biotechnology Select Industry Index, which uses a modified equal-weight approach. IBB tracks the NYSE Biotechnology Index. Read the benchmark rules and the current fund holdings together. Weighting rules help explain how much each fund depends on its largest positions, and trading can move weights between rebalances.'],
    ['Compare the portfolios on the same date','Download both holdings files from the issuers. Record their dates, sum the ten largest portfolio weights and check which companies appear in both funds. That gives you a repeatable way to compare concentration and overlap. Review the issuer’s expense ratio and use contemporaneous trading data when comparing execution costs.'],
    ['Follow the evidence behind a biotech holding','Use issuer filings to look up the major companies in each portfolio. Separate the expected dates of clinical milestones and regulatory decisions from reported outcomes. Recheck the ETF holdings before drawing conclusions about how an individual company event might affect the fund.'],
   ],
  },
  'zh-hant':{
   title:'XBI 與 IBB 怎麼比較？先看生技 ETF 的指數、權重與持股',
   summary:'用兩家發行商的公開資料，比較生技 ETF 的指數規則、持股集中度和重疊程度。',
   sections:[
    ['先確認追蹤哪個指數','XBI 追蹤採修正等權重方法的 S&P Biotechnology Select Industry Index。IBB 追蹤 NYSE Biotechnology Index。查閱指數規則時，同時打開發行商公布的最新持股。權重方法影響基金對前幾大持股的依賴程度，股價變動也會使權重在兩次再平衡之間變動。'],
    ['用同一天的資料比較兩檔','從兩家發行商下載持股，記下資料日期，再分別加總前十大持股權重，找出兩檔共同持有的公司。日後重做這兩個步驟，就能用相同口徑比較集中度與重疊度。費用率以發行商公告為準，比較成交成本時另找同一時段的交易資料。'],
    ['從基金持股回查公司公告','針對主要持股回查公司的官方申報，分清臨床與監管事件的預計日期和已公告的結果。評估單一公司事件對基金的影響之前，再核對該公司最近一次公布的持股權重。'],
   ],
  },
  sources:[
   {label:'State Street · XBI',url:'https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-biotech-etf-xbi'},
   {label:'iShares · IBB',url:'https://www.ishares.com/us/products/239699/ishares-us-biotechnology-etf'},
  ],
 },
 {
  id:'crypto-spot-etp-basics', category:'investing', market:'global', updated:'2026-12-05', status:'published', version:1,
  en:{
   title:'Bitcoin and Ether: direct ownership and spot ETPs',
   summary:'Check custody, fees and tracking before comparing ways to get exposure to BTC or ETH.',
   sections:[
    ['Identify what you would own','Buying bitcoin or ether directly gives you exposure to the asset through a wallet or trading platform. Buying a U.S. spot crypto ETP gives you shares in an exchange-traded product that holds the underlying asset. Check the prospectus for its structure, the named custodian and the risks described by the issuer.'],
    ['Compare prices and fees on the same basis','For each product, record the underlying asset, the quoted time, currency and fees. When looking at an ETP, check both its market price and net asset value. Trading spreads and any premium or discount can affect the price you pay. Crypto prices can move outside the ETP’s exchange trading hours.'],
    ['Keep stablecoin research separate','Stablecoin research starts with a different question. Check the issuer’s reserve disclosures and the terms for redeeming the token. For bitcoin and ether exposure, focus on asset price volatility, the custody arrangement and product tracking.'],
   ],
  },
  'zh-hant':{
   title:'比特幣、以太幣與現貨 ETP：先看持有方式、費用與託管',
   summary:'比較直接持有 BTC、ETH 與透過交易所交易商品取得曝險時，應核對的資料。',
   sections:[
    ['先確認持有的是什麼','直接買進比特幣或以太幣時，資產通常由錢包或交易平台保管。買進美國現貨加密 ETP 時，持有的是交易所交易商品的份額，由該商品持有底層資產。查閱公開說明書，核對產品架構、託管機構和發行商列出的風險。'],
    ['用相同口徑比較價格與費用','比較時先記下底層資產、報價時間、幣別和費用。查 ETP 時，同時看交易市價和資產淨值，留意買賣價差以及市價相對淨值的溢折價。加密資產價格在 ETP 所在交易所休市時仍可能變動。'],
    ['穩定幣另看儲備與贖回','研究穩定幣時，先查發行商公布的儲備資料及代幣贖回條件。研究比特幣、以太幣曝險時，則核對資產價格波動、託管安排及商品的追蹤表現。'],
   ],
  },
  sources:[
   {label:'SEC Investor.gov · Bitcoin and Ether ETP bulletin',url:'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/ETPBulletinSeptember2024'},
   {label:'SEC Investor.gov · Crypto Assets',url:'https://www.investor.gov/additional-resources/spotlight/crypto-assets'},
  ],
 },
];
