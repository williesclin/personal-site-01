// This dated comparison belongs only to the signed-off 4560 report.
export const caseId='tw-4560-strong-h-2026q3';
export function caseHeading(locale){
 return locale==='zh-hant'?'強信估值有多依賴同業選擇？':'How much does peer choice change Strong H’s valuation?';
}
export function caseSummary(locale){
 return locale==='zh-hant'?'四組同業都觸及 20 倍上限，折價 37.50%。只比伸興，折價縮至 4.31%，低於 30% 門檻。':'All four groups hit the 20× cap, implying a 37.50% discount. Using only peer 1558’s multiple gives 4.31%, below the 30% screen.';
}
export function casePanel(locale){
 const zh=locale==='zh-hant';
 const text=(tw,en)=>zh?tw:en;
 const rows=[
  [text('當日收盤','Closing price'),29,''],
  [text('四組同業 · 上限 20 倍','Four groups · capped at 20×'),46.4,'37.50%'],
  [text('只比伸興 · 約 13.06 倍','Peer 1558 alone · ≈13.06×'),30.31,'4.31%'],
 ];
 return '<section class="case-panel"><h2>'+caseHeading(locale)+'</h2><small>2026-12-31 · '+text('新台幣／股 · 線標示收盤，長條從零起算','TWD/share · Line at close, bars start at zero')+'</small>'+
 rows.map(([label,value,discount])=>'<div class="case-row"><span>'+label+'</span><b>'+value.toFixed(2)+(discount?' · '+text('折價 ','discount ')+discount:'')+'</b><div aria-hidden="true"><i style="width:'+value/46.4*100+'%"></i></div></div>').join('')+
 '<p>'+text('前三季 EPS 2.32 元 × 20 ＝ 46.40 元。四組都套用同一上限，只能算一次證據。改用伸興的 101.50 ÷ 7.77 倍數，估值降至 30.31 元，便不符合 30% 篩選。','Nine-month EPS of 2.32 × 20 gives 46.40. All groups share one cap. At peer 1558’s multiple of 101.50 ÷ 7.77 the value falls to 30.31 and misses the 30% screen.')+'</p><details><summary>'+text('怎麼算？哪些變化會推翻判斷？','Check the math and risks')+'</summary><p>'+
 text('折價 ＝ 1 − 收盤 ÷ 試算估值。用未捨入倍數計算，衡量價差，不代表未來報酬。當時股價相當於 12.5 倍前三季盈餘，若只給這個倍數，折價為零。','Discount = 1 − close ÷ estimated value, using unrounded multiples. It measures a gap, without predicting returns. At the observed multiple of 12.5× the gap disappears.')+'</p><p>'+
 text('前 11 個月營收年增 17.26%，但九個月獲利有季節性。下次財報要核對毛利率、庫存與營業現金流，收入增加能否轉為獲利？','Sales rose 17.26% through November, but nine-month earnings can be seasonal. Check margins, inventory and operating cash flow for evidence of conversion to earnings.')+'</p></details><nav><a href="#edition-chart-title">'+text('比較同業','Peers')+'</a><a href="#edition-chart-title-3">'+text('壓力測試','Stress test')+'</a><a href="#edition-sources">'+text('原始來源','Sources')+'</a></nav></section>';
}
