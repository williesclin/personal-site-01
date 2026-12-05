const hyundaiPhoto = {
 label: 'Taneli Rajala (Anonyme) · Wikimedia Commons',
 sourceUrl: 'https://commons.wikimedia.org/wiki/File:Hyundai_car_assembly_line.jpg',
 licenseName: 'CC BY 2.5',
 licenseUrl: 'https://creativecommons.org/licenses/by/2.5/',
};

const editions = {
 'sgov-30-day-sec-yield-vs-trailing-yield': {
  key: 'sgov-yields',
  en: {
   cover: 'SGOV: two yield measures for the same fund.',
   alt: 'iShares SGOV, December 2, 2026: 30-day SEC yield 3.94%, trailing 12-month yield 3.64%, and prospectus expense ratio 0.09%.',
   caption: 'Data from iShares SGOV fund facts on December 2, 2026. The figures use different periods and definitions.',
  },
  'zh-hant': {
   cover: '同一檔 SGOV 基金的兩種收益率。',
   alt: 'iShares SGOV，2026 年 12 月 2 日：30 日 SEC 收益率 3.94%，近 12 個月收益率 3.64%，公開說明書費用率 0.09%。',
   caption: '資料來源為 iShares SGOV 基金資料，觀測日為 2026 年 12 月 2 日。兩種收益率採不同期間及口徑。',
  },
 },
 '0050-006208-how-to-compare-same-index-etfs': {
  key: 'taiwan-50-costs',
  en: {
   cover: '0050 and 006208 track the same Taiwan 50 benchmark.',
   alt: '0050 estimated management fee was 0.0671% on December 3, 2026. The 006208 total expense ratio was 0.23% for 2025. These are different measures, not a like-for-like cost ranking.',
   caption: 'Data from Yuanta and Fubon fund disclosures. Compare the same cost definition and period before drawing a conclusion.',
  },
  'zh-hant': {
   cover: '0050 與 006208 追蹤同一個臺灣 50 指數。',
   alt: '0050 在 2026 年 12 月 3 日的估算經理費為 0.0671%。006208 的 2025 年度總費用率為 0.23%。兩個數字的定義與期間不同。',
   caption: '資料來源為元大及富邦投信。比較基金成本前，先取同一期間及口徑。',
  },
 },
 'wday-stock-research': {
  key: 'workday-value',
  en: {
   cover: 'Workday valuation: three illustrative scenarios.',
   alt: 'Workday illustrative valuation scenarios in USD per share: downside 155, base 196, upside 234. Annual EPS growth assumptions are 6%, 10% and 14%, with FY28 multiples of 13.5, 16.5 and 19 times.',
   caption: 'QuantPath Labs developed these scenarios from Workday FY27 Q3 and SEC filings. Growth rates, multiples and implied values are model assumptions or outputs.',
  },
  'zh-hant': {
   cover: 'Workday 的三種估值情境。',
   alt: 'Workday 示意估值每股美元：保守 155、基準 196、樂觀 234。每股盈餘年增率假設分別為 6%、10% 和 14%，2028 財年本益比為 13.5、16.5 和 19 倍。',
   caption: '資料來源為 Workday 2027 財年第三季財報及 SEC 申報。成長率、本益比及估值為 QuantPath Labs 的情境假設或推估結果。',
  },
 },
 'hyundai-ulsan-ev-ramp-2026': {
  key: 'hyundai-ulsan',
  en: {
   cover: 'Archival photo of a Hyundai assembly line in Ulsan in 2006, separate from the new EV plant.',
   creditCaption: 'Hyundai Ulsan assembly line, July 2006 archive. The article covers the new EV plant. Photo cropped, labeled and converted to WebP.',
   alt: 'Designed annual capacity at Hyundai’s new Ulsan EV plant: up to 200,000 EVs per year. Preliminary global Hyundai Motor sales: 331,494 vehicles in November 2026, across all models.',
   caption: 'Data from Hyundai Motor’s December 3 plant announcement and December 1 preliminary sales release. These figures measure design capacity and group sales.',
  },
  'zh-hant': {
   cover: '2006 年現代汽車蔚山廠組裝線的歷史照片，本文另報導新建電動車廠。',
   creditCaption: '2006 年 7 月攝於現代汽車蔚山廠組裝線。本文報導的是新建的電動車廠。照片已裁切、加註並轉為 WebP。',
   alt: '現代汽車蔚山新電動車廠的設計年產能最高 20 萬輛。2026 年 11 月全公司各車款全球初步銷量為 331,494 輛。',
   caption: '資料來源為現代汽車 12 月 3 日完工公告及 12 月 1 日初步銷售公告。兩項數字分別衡量設計產能與全公司銷量。',
  },
 },
 '0050-006208-entry-watch-december-2026': {
  key: 'taiwan-50-entry',
  en: {cover: 'Trading watch for 0050 and 006208, December 4, 2026.'},
  'zh-hant': {cover: '0050 與 006208 進場觀察，2026 年 12 月 4 日。'},
 },
};

export function editorialVisualFor(article, locale) {
 const edition = editions[article?.id];
 const content = edition?.[locale];
 if (!content) return null;
 const stem = `/images/news/featured-${edition.key}-${locale}`;
 const credit = content.creditCaption ? {caption: content.creditCaption, attribution: hyundaiPhoto} : {};
 const cover = {src: `${stem}-cover.webp`, smallSrc: `${stem}-cover-480.webp`, alt: content.cover, width: 960, height: 540, ...credit};
 const share = {src: `${stem}-share.webp`, alt: content.cover, width: 1200, height: 630};
 const evidence = content.alt ? {
  src: `${stem}-evidence.webp`, alt: content.alt, caption: content.caption, width: 1200, height: 760,
 } : null;
 return {cover, share, evidence};
}
