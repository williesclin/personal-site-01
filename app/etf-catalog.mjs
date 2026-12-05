// Editorial fund facts; no quote/holdings redistribution licence is implied.
export const ETF_REVIEWED='2026-09-25';
export const ETFS=[
  {
    "symbol": "IVV",
    "name": "iShares Core S&P 500 ETF",
    "expense": 0.03,
    "benchmark": "S&P 500 Index",
    "scope": {
      "en": "U.S. large-cap equities",
      "zh-hant": "美國大型股"
    },
    "url": "https://www.ishares.com/us/products/239726/ishares-core-sp-500-etf",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "market",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Equity drawdowns; market-cap concentration.",
      "zh-hant": "股市回撤與市值集中風險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "ITOT",
    "name": "iShares Core S&P Total U.S. Stock Market ETF",
    "expense": 0.03,
    "benchmark": "S&P Total Market Index",
    "scope": {
      "en": "U.S. total equity market",
      "zh-hant": "美國整體股票市場"
    },
    "url": "https://www.ishares.com/us/products/239724/ishares-core-sp-total-us-stock-market-etf",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "market",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Equity drawdowns; market-cap concentration.",
      "zh-hant": "股市回撤與市值集中風險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "IXUS",
    "name": "iShares Core MSCI Total International Stock ETF",
    "expense": 0.07,
    "benchmark": "MSCI ACWI ex USA IMI Index (Net)",
    "scope": {
      "en": "Developed and emerging equities outside the U.S.",
      "zh-hant": "美國以外已開發與新興市場股票"
    },
    "url": "https://www.ishares.com/us/products/244048/ishares-core-msci-total-international-stock-etf",
    "exposure": "Global ex-US",
    "currency": "USD",
    "market": "US-listed",
    "group": "international",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Country, currency and geopolitical risk; USD listing does not remove local currency exposure.",
      "zh-hant": "國家、匯率與地緣風險；美元上市不代表消除當地貨幣曝險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "QQQM",
    "name": "Invesco NASDAQ 100 ETF",
    "expense": 0.15,
    "benchmark": "NASDAQ-100 Index",
    "scope": {
      "en": "Large Nasdaq-listed nonfinancial companies",
      "zh-hant": "Nasdaq 上市大型非金融公司"
    },
    "url": "https://www.invesco.com/us/financial-products/etfs/product-detail?audienceType=Investor&productId=ETF-QQQM",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "growth",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Growth-stock concentration and sensitivity to discount rates.",
      "zh-hant": "成長股集中與折現率變化風險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "QQQ",
    "name": "Invesco QQQ",
    "expense": 0.18,
    "benchmark": "NASDAQ-100 Index",
    "scope": {
      "en": "Large Nasdaq-listed nonfinancial companies",
      "zh-hant": "Nasdaq 上市大型非金融公司"
    },
    "url": "https://www.invesco.com/us/en/financial-products/etfs/invesco-qqq-trust-series-1.html",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "growth",
    "stage": 2,
    "reviewed": "2026-12-05",
    "risk": {
      "en": "Growth-stock concentration and sensitivity to discount rates.",
      "zh-hant": "成長股集中與折現率變化風險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "SMH",
    "name": "VanEck Semiconductor ETF",
    "expense": 0.35,
    "benchmark": "MVIS US Listed Semiconductor 25 Index",
    "scope": {
      "en": "U.S.-listed semiconductor producers and equipment",
      "zh-hant": "美國上市半導體生產與設備公司"
    },
    "url": "https://www.vaneck.com/us/en/investments/semiconductor-etf-smh/",
    "exposure": "Global",
    "currency": "USD",
    "market": "US-listed",
    "group": "semiconductors",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Semiconductor cycle, export restrictions and concentrated holdings.",
      "zh-hant": "半導體景氣循環、出口限制與持股集中。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "CIBR",
    "name": "First Trust Nasdaq Cybersecurity ETF",
    "expense": 0.58,
    "benchmark": "Nasdaq CTA Cybersecurity Index",
    "scope": {
      "en": "Cybersecurity companies",
      "zh-hant": "網路安全公司"
    },
    "url": "https://www.ftportfolios.com/retail/etf/etfsummary.aspx?ticker=CIBR",
    "exposure": "Global",
    "currency": "USD",
    "market": "US-listed",
    "group": "cybersecurity",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Industry concentration, valuations and technology competition.",
      "zh-hant": "產業集中、估值與技術競爭。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "0050",
    "name": "Yuanta Taiwan 50 ETF",
    "expense": null,
    "benchmark": "FTSE TWSE Taiwan 50 Index",
    "scope": {
      "en": "Taiwan large-cap equities",
      "zh-hant": "台灣大型股"
    },
    "url": "https://www.yuantaetfs.com/product/detail/0050/Basic_information",
    "exposure": "TW",
    "currency": "TWD",
    "market": "TW-listed",
    "group": "taiwan",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Taiwan market and technology concentration; geopolitical risk.",
      "zh-hant": "台灣市場與科技業集中、地緣風險。"
    },
    "feeNote": {
      "en": "Tiered management and custody fees; total expense ratio not verified.",
      "zh-hant": "經理費與保管費採分級計算；總費用率未核實。"
    }
  },
  {
    "symbol": "006208",
    "name": "Fubon Taiwan 50 ETF",
    "expense": null,
    "benchmark": "FTSE TWSE Taiwan 50 Index",
    "scope": {
      "en": "Taiwan large-cap equities",
      "zh-hant": "台灣大型股"
    },
    "url": "https://www.fubon.com/asset-management/fund/info/fund?Fd=40",
    "exposure": "TW",
    "currency": "TWD",
    "market": "TW-listed",
    "group": "taiwan",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Taiwan market and technology concentration; geopolitical risk.",
      "zh-hant": "台灣市場與科技業集中、地緣風險。"
    },
    "feeNote": {
      "en": "Tiered management and custody fees; total expense ratio not verified.",
      "zh-hant": "經理費與保管費採分級計算；總費用率未核實。"
    }
  },
  {
    "symbol": "EWJ",
    "name": "iShares MSCI Japan ETF",
    "expense": 0.49,
    "benchmark": "MSCI Japan Index (Net)",
    "scope": {
      "en": "Japanese large- and mid-cap equities",
      "zh-hant": "日本大型與中型股"
    },
    "url": "https://www.ishares.com/us/products/239665/ishares-msci-japan-etf",
    "exposure": "JP",
    "currency": "USD",
    "market": "US-listed",
    "group": "international",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Country, currency and geopolitical risk; USD listing does not remove local currency exposure.",
      "zh-hant": "國家、匯率與地緣風險；美元上市不代表消除當地貨幣曝險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "EZU",
    "name": "iShares MSCI Eurozone ETF",
    "expense": 0.5,
    "benchmark": "MSCI EMU Index (Net)",
    "scope": {
      "en": "Developed eurozone large- and mid-cap equities",
      "zh-hant": "歐元區已開發市場大型與中型股"
    },
    "url": "https://www.ishares.com/us/products/239644/ishares-msci-emu-etf",
    "exposure": "EU",
    "currency": "USD",
    "market": "US-listed",
    "group": "international",
    "stage": 1,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Country, currency and geopolitical risk; USD listing does not remove local currency exposure.",
      "zh-hant": "國家、匯率與地緣風險；美元上市不代表消除當地貨幣曝險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "VTI",
    "name": "Vanguard Morningstar Total Stock Market ETF",
    "expense": 0.03,
    "benchmark": "Morningstar US Total Market Index",
    "scope": {
      "en": "Broad U.S. equity exposure",
      "zh-hant": "美國廣泛股票曝險"
    },
    "url": "https://advisors.vanguard.com/investments/products/vti/vanguard-total-stock-market-etf",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "market",
    "stage": 2,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Equity drawdowns; market-cap concentration.",
      "zh-hant": "股市回撤與市值集中風險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "SGOV",
    "name": "iShares 0-3 Month Treasury Bond ETF",
    "expense": 0.09,
    "benchmark": "ICE 0-3 Month US Treasury Securities Index",
    "scope": {
      "en": "U.S. Treasury bills with short remaining maturities",
      "zh-hant": "短期美國國庫券"
    },
    "url": "https://www.ishares.com/us/products/314116/ishares-0-3-month-treasury-bond-etf",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "short-bonds",
    "stage": 2,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Reinvestment, inflation and USD currency risk; not a bank deposit.",
      "zh-hant": "再投資、通膨與美元匯率風險；並非銀行存款。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "BND",
    "name": "Vanguard Total Bond Market ETF",
    "expense": 0.03,
    "benchmark": "Bloomberg U.S. Aggregate Float Adjusted Index",
    "scope": {
      "en": "Broad U.S. investment-grade bonds",
      "zh-hant": "美國廣泛投資等級債券"
    },
    "url": "https://advisors.vanguard.com/investments/products/bnd/vanguard-total-bond-market-etf",
    "exposure": "US",
    "currency": "USD",
    "market": "US-listed",
    "group": "bonds",
    "stage": 2,
    "reviewed": "2026-09-25",
    "risk": {
      "en": "Interest-rate duration, credit and prepayment risk.",
      "zh-hant": "利率存續期間、信用與提前償還風險。"
    },
    "feeNote": {
      "en": "Prospectus expense ratio; excludes brokerage, spreads and taxes.",
      "zh-hant": "公開說明書費用率；未含交易佣金、價差與稅。"
    }
  },
  {
    "symbol": "IAU",
    "name": "iShares Gold Trust",
    "expense": 0.25,
    "feeType": "sponsor",
    "benchmark": "Gold bullion (trust)",
    "scope": {
      "en": "Physical gold exposure through a listed trust",
      "zh-hant": "透過上市信託取得實體黃金曝險"
    },
    "url": "https://www.ishares.com/us/products/239561/ishares-gold-trust",
    "exposure": "Global",
    "currency": "USD",
    "market": "US-listed",
    "group": "gold",
    "stage": 2,
    "reviewed": "2026-12-05",
    "risk": {
      "en": "Gold-price and USD currency risk; no operating cash flow. A trust, not a 1940 Act fund.",
      "zh-hant": "金價與美元匯率風險；無營運現金流，為信託而非 1940 年法案註冊基金。"
    },
    "feeNote": {
      "en": "Annual sponsor fee stated in the prospectus. Brokerage, bid–ask spreads, taxes and other trust expenses may apply separately.",
      "zh-hant": "公開說明書列載的年度信託發起人費用率。交易佣金、買賣價差、稅及其他信託費用可能另行產生。"
    }
  }
];
