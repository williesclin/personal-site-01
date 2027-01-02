import './pricing-layout.css';
import {PLANS} from './membership.mjs';
import releaseGate from '../data/membership-release-gate.json';
import {membershipReleaseReadiness} from './membership-release-gate.mjs';
import {loginHref,safeReturnPath} from './return-path.mjs';
import {readingPublicLocale} from './localized-ui/scope.mjs';
export function Pricing({locale='en'}:{locale?:string}){
 const zh=locale==='zh-hant',t=(en:string,cn:string)=>zh?cn:en;
 const readingLocale=readingPublicLocale(locale);
 const requestedReturn=typeof window==='undefined'?null:new URLSearchParams(window.location.search).get('return');
 const comparison=/^\/(?:en|zh-hant|ja|ko|es)\/study\/(\?[^#]*)?$/.exec(safeReturnPath(requestedReturn,readingLocale)??'');
 const destination=comparison?`/${readingLocale}/study/`:`/${readingLocale}/pricing/`;
 const returnQuery=comparison?.[1]??'';
 const signIn=loginHref(readingLocale,destination,returnQuery);
 const signUp=loginHref(readingLocale,destination,returnQuery,'signup');
 const release=membershipReleaseReadiness(releaseGate);
 const rows=[{id:'free',name:'Free',status:t('Available now','目前可用'),intro:t('Free lottery research after verified sign-in.','完成驗證並登入後，免費使用樂透研究。'),features:[t('Taiwan: Lotto 6/49, Super Lotto and Daily 539','台灣：大樂透、威力彩、今彩 539'),t('U.S.: Powerball & Mega Millions winning-number history','美國：Powerball、Mega Millions 中獎號碼歷史'),t('Historical results, multidimensional analysis and conditional number selection','歷史開獎、多維分析與條件選號'),t('Personal plans and records','個人規劃與紀錄'),t('Limited stock/ETF preview','指定股票／ETF 預覽')]},{id:'research',name:'Research',status:t('Planned · subscriptions not open','規劃方案 · 尚未開放訂閱'),intro:t('Company and ETF research you can save and revisit.','可儲存、比較及持續追蹤的公司與 ETF 研究。'),features:[t('Everything in Free','包含 Free 全部功能'),t('Financial trends, multi-condition screening and comparisons','財報趨勢、多條件篩選與比較'),t('ETF scope and expense comparison','ETF 範圍與費用比較'),t('30 watched symbols · 5 saved conditions','30 個觀察標的 · 5 組儲存條件'),t('Standard results and export','標準結果與匯出')]},{id:'pro',name:'Pro',status:t('In development · subscriptions not open','開發規劃中 · 尚未開放訂閱'),intro:t('Deeper comparison and reproducible model evaluation.','更深入的比較與可重現模型驗證。'),features:[t('Everything in Research','包含 Research 全部功能'),t('Multi-factor analysis and portfolio risk','多因子分析與投資組合風險'),t('Scenario analysis and validated backtesting','情境分析與經驗證的策略回測'),t('200 watched symbols · 30 saved conditions','200 個觀察標的 · 30 組儲存條件'),t('Advanced reports with versions, assumptions and limitations','附版本、假設及限制的進階報告')]}];
 return <div className="pricing-layout">
 <section className="pricing-entry" aria-labelledby="pricing-start">
  <div>
   <h2 id="pricing-start">{t('Stocks and ETFs','股票與 ETF 能用哪些功能？')}</h2>
   <div className="qp-rights">
    <p><b>{t('Public','免登入')}</b>　{t('Directory, public reports and local follows','查目錄、讀公開研究、本機追蹤公告')}</p>
    <p><b>{t('Free account','免費帳號')}</b>　{t('Sync followed news across devices. Screening excluded.','跨裝置同步追蹤動態。免費帳號不含選股。')}</p>
    <p><b>{t('Existing access','需既有資格')}</b>　{t('Screening requires active Research or Pro. New subscriptions are closed.','選股需有效 Research 或 Pro，暫不開放申購。')}</p>
   </div>
   <div className="public-actions">
    <a className="btn primary" href={'/'+readingLocale+'/reports/'}>{t('Explore public reports','先看公開研究')}</a>
    <a className="btn" href={signUp}>{t('Create a free account','建立免費帳號')}</a>
    <a className="btn" href={signIn}>{t('Sign in','登入')}</a>
    {comparison&&<a className="btn" href={destination+returnQuery+'#compare'}>{t('Back to comparison','返回比較')}</a>}
   </div>
  </div>
  <a className="pricing-preview-link" href={`/${locale}/research/#research-preview`}>
   <strong>{t('Try the public research preview','試用公開研究預覽')}</strong>
   <span>{t('NVIDIA financials and IVV fund information','NVIDIA 財報與 IVV 基金資料')}</span>
  </a>
 </section>
 <p className="pricing-plan-note">{t('Research and Pro subscriptions are planned. Prices shown in USD are monthly launch estimates. Checkout is closed.','Research 與 Pro 為預定推出的訂閱方案，標示價格是預估美元月費，目前結帳尚未開放。')}</p>
 <div className="public-grid pricing-plan-grid">{rows.map(r=><article className="public-card" key={r.id}><p className="eyebrow">{r.status}</p><h2 lang="en">{r.name}</h2><p style={{fontSize:32,fontWeight:700}}>US${PLANS[r.id].price}<small style={{fontSize:15,fontWeight:400}}> / {t('month','月')}</small></p><p>{r.intro}</p><ul style={{paddingLeft:20,lineHeight:2}}>{r.features.map(f=><li key={f}>{f}</li>)}</ul>{r.id==='free'?<><a className="btn primary" href={'/'+readingLocale+'/reports/'}>{t('Explore public reports','先看公開研究')}</a>
    <a className="btn" href={signUp}>{t('Create a free account','建立免費帳號')}</a><p><a href={signIn}>{t('Already a member? Sign in','已有帳號？登入')}</a></p></>:<button className="btn" disabled>{t('Not open for purchase','尚未開放購買')}</button>}</article>)}</div>
 <h2>{t('Lottery tools','樂透工具')}</h2>
 <section className="public-note"><h2>{t('What is ready today?','目前實際完成什麼？')}</h2><p>{t('Three Taiwan lottery tools plus Powerball and Mega Millions winning-number history are available to signed-in members. Stock research currently covers 50 companies and 14 ETF / trust profiles; the public preview shows NVIDIA and IVV. Account entitlement checks and research saving are built, but paid membership sales remain closed.','已登入會員可使用三個台灣彩種完整工具，並查詢 Powerball 與 Mega Millions 中獎號碼歷史。目前股票研究範圍為 50 家公司及 14 檔 ETF／信託；公開預覽僅展示 NVIDIA 與 IVV。帳號權限及研究儲存已建置，付費會員仍未開始銷售。')}</p><a href={zh?'/zh-hant/research/':'/en/research/'}>{t('Explore the public preview','查看公開預覽')} →</a></section>
 <section className="reading-panel"><h2>{t('Feature availability','功能開放狀態')}</h2><dl className="pricing-feature-list">{[
 [t('Three Taiwan lottery tools','三個台灣樂透完整工具'),'Free / Research / Pro',t('Available after verified sign-in','驗證登入後可用')],
 [t('Powerball & Mega Millions winning-number history','Powerball／Mega Millions 中獎號碼歷史'),'Free / Research / Pro',t('Automatically refreshed government-source snapshots','政府來源快照自動更新')],
 [t('NVIDIA / IVV preview','NVIDIA／IVV 預覽'),t('Public','公開'),t('Available now','目前可用')],
 [t('50 companies · annual / quarterly / TTM · 14 funds','50 公司・年度／季度／TTM・14 基金'),'Research / Pro',t('Built; effective membership required; not on sale','已建置；需有效資格；尚未銷售')],
 [t('Account watchlist, conditions and comparison chart layouts','帳號觀察清單、條件與比較圖表版面'),'Research / Pro',t('30 / 5 or 200 / 30; saved layouts restore the supported comparison fields','30／5 或 200／30；已儲存版面可還原支援的比較欄位')],
 [t('ChatGPT holding research','ChatGPT 持倉研究'),'Research / Pro',t('Uses your own OpenAI API key and API billing','使用自己的 OpenAI API 金鑰，API 用量獨立計費')],
 [t('SEC filing events','SEC 申報事件'),t('Limited public preview; Research / Pro for full records','有限公開預覽；完整紀錄需 Research／Pro'),t('Source observations; not a general news feed','來源觀測；不是一般新聞來源')],
 [t('General news, social sentiment and AI alerts','一般新聞、社群情緒與 AI 警示'),t('Not available','尚未開放'),t('Source access and model validation pending','待來源接入與模型驗證')],
 [t('Advanced models, portfolio risk and backtests','進階模型、投資組合風險與回測'),'Pro',t('Not released','尚未發布')]
 ].map(([feature,access,status])=><div key={feature}><dt>{feature}</dt><dd><strong>{access}</strong><span>{status}</span></dd></div>)}</dl></section>
 <details className="reading-disclosure"><summary>{t('Launch requirements','啟售條件與檢查進度')}</summary>
 <section className="public-note"><h2>{t('Before paid launch' ,'開始收費前')}</h2><p>{t('Research requires verified coverage of at least 30 companies and 10 ETFs, usable screening and export, account saving, payment/cancellation testing and review of data rights and applicable regulation. Pro opens only after its advanced tools and evaluations are delivered.','Research 須完成至少 30 家公司及 10 檔 ETF 的資料驗證、可用的篩選與匯出、帳號儲存、付款與取消測試，以及資料權利和適用法規審查。Pro 須在進階工具與驗證完成後才開放。')}</p><p>{t('Planned billing: monthly only, no annual commitment or lifetime plan. Cancellation stops future renewal; paid access continues until the paid-through date, then returns to Free. Expiry does not automatically delete saved research. A retention and data-access policy will be finalized before sales; a downgrade may require reducing saved items before editing. Final tax, refund and billing terms will be shown before checkout is enabled.','預定採月繳，不綁年約、不提供終身方案。取消後不再續訂，已付費權益保留到期限結束，之後回到 Free。到期不會自動刪除研究紀錄；保存與資料取回政策將在銷售前完成。降級後若超出上限，需先減少保存項目再編輯。金流開放前會公布稅費、退款及完整帳務條款。')}</p></section>
 <details className="reading-disclosure"><summary>{t('Paid launch evidence','付費發布證據')}</summary><p><strong>{t('Required checks passed','必要檢查通過數')} {release.research.passed} / {release.research.total}. {t('Checkout remains off.','結帳仍維持關閉。')}</strong> {t('Review date','檢查日期')} <time dateTime={release.reviewedOn}>{release.reviewedOn}</time>. {t('A gate passes when its production acceptance and policy evidence are complete.','正式驗收與政策證據完整後，該項檢查才會通過。')}</p><div className="eq-scroll" tabIndex={0} aria-label={t('Paid launch evidence gates','付費發布證據閘門')}><table><thead><tr><th>{t('Gate','閘門')}</th><th>{t('Evidence today','目前證據')}</th><th>{t('Status','狀態')}</th></tr></thead><tbody>{release.gates.map(g=><tr key={g.id}><th>{g.label[zh?'zh-hant':'en']}</th><td>{g.detail[zh?'zh-hant':'en']}</td><td>{g.status==='passed'?t('Passed','已通過'):g.status==='not_started'?t('Not started','尚未開始'):t('Pending','待完成')}</td></tr>)}</tbody></table></div></details>
 </details>
 <section className="public-note"><h2>{t('Research and responsible use','研究與責任使用')}</h2><p>{t('Higher tiers provide more tools, not guaranteed accuracy or returns. Lottery results are independent under the stated assumptions; historical frequencies do not improve the next draw’s odds. Stock tools do not reuse lottery probability assumptions. Investments can lose value. No trading, ticket sales, proxy betting or guaranteed-return services.','較高方案提供更多工具，不承諾更準確或保證收益。樂透在所述假設下為獨立開獎，歷史頻率不提高下一期機率；股票工具不沿用樂透的機率假設。投資可能虧損。本站不提供交易、彩券銷售、代購投注或保證獲利服務。')}</p></section></div>;
}
