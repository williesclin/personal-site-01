export const portfolioOutlookScenarioVersion = '2026-12-01.1';

const text = (en, zh) => ({en, zh});

// These are conditional research lenses. Market direction is never inferred from
// a scheduled date or a single release, and the same release can support mixed outcomes.
const scenarios = {
 US: {
  inflation: {
   base: text('Compare the release with the prior reading on the same basis. Check which components drove the change.', '先與同口徑的前值比較，再看哪些項目推動變化。'),
   upside: text('If persistent price pressures cool and Treasury yields ease, check whether rate-sensitive shares participate.', '若較持久的物價壓力降溫、美債殖利率回落，確認利率敏感股是否跟上。'),
   downside: text('If price pressures broaden and Treasury yields rise, check whether rate-sensitive shares underperform the broad market.', '若漲價範圍擴大、美債殖利率上升，確認利率敏感股是否弱於大盤。'),
   watch: text('Check persistent price components, the 2-year Treasury yield and technology shares relative to the broad market.', '看持續性物價項目、2 年期美債殖利率與科技股相對大盤表現。'),
   invalidation: text('Revisit the scenario if volatile components explain the move or yields reverse their initial reaction.', '若波動較高的項目主導變化，或殖利率反轉，重新檢視情境。'),
   followThrough: text('Cross-check the next inflation report and Fed communication for a consistent change in price pressure and policy expectations.', '用下一期物價報告與聯準會訊息，確認價格壓力與政策預期是否同向變化。')
  },
  labor: {
   base: text('Check the reported labor measure and its revisions against other official employment readings.', '檢查這次公布的就業指標與修正值，並和其他官方就業數據交叉核對。'),
   upside: text('If hiring holds up and wage pressure eases, check whether rate-sensitive shares and cyclicals both participate.', '若聘僱維持而薪資壓力放緩，檢查利率敏感股與景氣循環股是否都跟上。'),
   downside: text('If hiring weakens broadly or wage pressure lifts yields, check for corresponding weakness in cyclicals or rate-sensitive shares.', '若聘僱普遍走弱，或薪資壓力推高殖利率，分別檢查景氣循環股或利率敏感股是否走弱。'),
   watch: text('Cross-check payrolls, unemployment and wages when available, plus the 2-year Treasury yield.', '有資料時交叉檢查非農就業、失業率、薪資與 2 年期美債殖利率。'),
   invalidation: text('Revisit the scenario if revisions, participation or hours worked change the initial interpretation.', '若修正值、勞參率或工時改變原先解讀，重新檢視情境。'),
   followThrough: text('Compare the next payroll and hiring releases for confirmation. Track whether demand indicators move in the same direction.', '用下一期非農與聘僱資料確認，並看需求指標是否同向。')
  },
  policy: {
   base: text('Compare the Fed’s decision or communication with its last published guidance. Check the bond-market response.', '對照聯準會決策或訊息與前次公開指引，再看債市反應。'),
   upside: text('If guidance points to easier financial conditions and yields ease without a deterioration in growth, check broad equity participation.', '若指引偏向寬鬆、殖利率回落且成長未惡化，確認漲勢是否擴及大盤。'),
   downside: text('If guidance implies tighter conditions and yields rise, check rate-sensitive shares and the dollar for confirmation.', '若指引偏向緊縮、殖利率走高，檢查利率敏感股與美元反應是否一致。'),
   watch: text('Read the Fed statement or minutes. Check the 2-year Treasury yield, the dollar and broad equity participation.', '先看聯準會聲明或會議紀要，再核對 2 年期美債殖利率、美元與大盤漲跌分布。'),
   invalidation: text('Revisit the scenario if yields and the dollar reverse or other releases explain the policy repricing.', '若殖利率與美元反轉，或政策預期變化主要來自其他數據，重新檢視情境。'),
   followThrough: text('Review the next inflation and employment reports for consistency with the policy guidance and financing conditions.', '用下一期物價與就業報告核對政策指引和融資條件是否延續。')
  },
  growth: {
   base: text('Check what drove the change in output and whether the release is preliminary or revised.', '先拆解產出變化的來源，區分初估與修正。'),
   upside: text('If growth broadens across consumption and investment without a sharp rise in financing costs, check cyclical sectors.', '若消費與投資一同轉強、融資成本未明顯走高，觀察景氣循環類股是否跟上。'),
   downside: text('If demand weakens across components, check for weaker cyclical earnings guidance and widening credit spreads.', '若多項需求分項同步走弱，觀察景氣循環企業展望與信用利差。'),
   watch: text('Where available, compare real spending and investment with inventories, trade and revisions.', '有分項時，對照實質消費、投資、存貨、貿易與修正值。'),
   invalidation: text('Revisit the scenario if inventories, trade or revisions materially change what the headline suggests about demand.', '若存貨、貿易或修正值改變總量數字對需求的解讀，重新檢視情境。'),
   followThrough: text('Compare the next spending and production releases with company guidance to check whether growth persists.', '用下一期支出、生產與企業展望核對成長是否延續。')
  },
  trade: {
   base: text('Check exports and imports separately. Look for changes in volumes, prices or timing before interpreting the headline.', '分開看出口與進口，先核對數量、價格和出貨時點，再解讀總量。'),
   upside: text('If export volumes and orders improve across categories, check whether exposed sectors report stronger demand.', '若出口量與訂單在多個產業改善，核對相關企業是否回報需求轉強。'),
   downside: text('If export volumes weaken or import costs rise broadly, check margin commentary across affected industries.', '若出口量轉弱或進口成本普遍上升，核對相關產業的利潤率展望。'),
   watch: text('Check trade in real terms where available, industry breakdowns, the dollar and relevant earnings commentary.', '有資料時核對實質貿易、產業分項、美元與相關企業財報說明。'),
   invalidation: text('Revisit the scenario if price, exchange-rate or shipment timing effects account for most of the headline change.', '若總量主要受價格、匯率或出貨時間影響，重新檢視情境。'),
   followThrough: text('Compare the next orders and trade releases with company margins to test whether demand changed.', '以後續訂單、貿易資料與企業利潤率核對需求是否真的改變。')
  }
 },
 TW: {
  inflation: {
   base: text('Check headline inflation against its prior reading. Separate food and energy from more persistent components.', '將整體物價與前值比較，分開看食品、能源和較持久的項目。'),
   upside: text('If persistent prices ease and real spending holds, check reports from consumer-facing companies.', '若持續性物價降溫、實質消費維持，核對內需企業營運。'),
   downside: text('If price pressure spreads and domestic demand softens, check costs and margins at domestic-facing companies.', '若物價壓力擴散、內需轉弱，檢查內需企業成本與利潤率。'),
   watch: text('Check core CPI, food and energy, USD/TWD and real spending when available.', '看核心 CPI、食品及能源、美元兌台幣，以及可取得的實質消費數據。'),
   invalidation: text('Revisit the scenario if weather, energy or comparison-base effects account for most of the move.', '若變化主要來自天候、能源或比較基期，重新檢視情境。'),
   followThrough: text('Compare the next CPI and consumption releases with central-bank guidance to assess persistence.', '用下一期物價、消費與央行指引，確認變化是否延續。')
  },
  labor: {
   base: text('Compare employment conditions with the prior month or comparable seasonally adjusted readings.', '將就業情況與上期或可比較的季調數據對照。'),
   upside: text('If employment and real earnings improve together, check whether domestic demand indicators confirm the change.', '若就業與實質薪資同步改善，檢查內需指標是否確認這個方向。'),
   downside: text('If hiring softens across sectors and spending also loses momentum, reassess domestic demand exposure.', '若多個產業聘僱放緩、消費也降溫，重新檢視內需曝險。'),
   watch: text('Check unemployment, participation, employment by industry and real earnings when available.', '查看失業率、勞參率、各產業就業和可取得的實質薪資。'),
   invalidation: text('Revisit the scenario if seasonality or a shift in participation explains the headline move.', '若變化來自季節性或勞參率改變，重新檢視情境。'),
   followThrough: text('Use the next employment, earnings and retail reports to check whether the demand signal persists.', '用後續就業、薪資和零售數據確認內需訊號是否延續。')
  },
  policy: {
   base: text('Compare the central bank’s current statement with its last decision. Check whether credit measures also changed.', '比較央行本期聲明與前次決議，確認信用管制是否同步調整。'),
   upside: text('If financing conditions ease and business demand remains steady, check local credit-sensitive sectors for confirmation.', '若融資條件放寬且企業需求維持，觀察本地信用敏感類股是否跟上。'),
   downside: text('If financing conditions tighten and lending demand weakens, check the most exposed domestic sectors.', '若融資條件收緊、借貸需求轉弱，核對曝險較高的內需產業。'),
   watch: text('Check the policy rate, any changes in credit measures, local yields and USD/TWD.', '查看政策利率、信用管制變化、本地殖利率與美元兌台幣。'),
   invalidation: text('Revisit the scenario if local yields or lending data contradict the initial reading of the statement.', '若本地殖利率或放款資料與聲明的初步解讀不一致，重新檢視情境。'),
   followThrough: text('Compare the next credit and inflation readings with the policy statement to check its effect on financing conditions.', '用後續放款和物價數據核對政策對融資條件的影響。')
  },
  growth: {
   base: text('Distinguish changes in domestic demand from exports. Check the release vintage and recent revisions.', '區分內需與出口對成長的貢獻，並核對資料版本和近期修正。'),
   upside: text('If investment and domestic or external demand improve together, check which industries are participating.', '若投資與內需或外需同步改善，核對改善集中在哪些產業。'),
   downside: text('If investment and demand both soften, check affected companies’ revenue trends and guidance.', '若投資與需求都放緩，檢查相關企業營收與展望。'),
   watch: text('Compare consumption, capital formation, exports and company guidance where available.', '有資料時並列消費、資本形成、出口與企業展望。'),
   invalidation: text('Revisit the scenario if revisions or one-off shipments change the initial growth interpretation.', '若修正或一次性出貨改變成長解讀，重新檢視情境。'),
   followThrough: text('Cross-check the next exports, production and monthly revenue releases for evidence of a sustained change.', '用下一期出口、生產與企業月營收核對變化是否持續。')
  },
  trade: {
   base: text('Compare export and import data separately. Check currency effects, seasonality and shipment timing.', '分開看出口與進口，核對匯率、季節性和出貨時點。'),
   upside: text('If orders and shipments improve across categories, check whether exporters report stronger demand.', '若多項產品訂單與出貨同步改善，檢查出口企業是否回報需求轉強。'),
   downside: text('If shipments weaken broadly or import costs rise, check exporter revenue and margin guidance.', '若出貨普遍轉弱或進口成本升高，檢查出口企業營收與利潤率展望。'),
   watch: text('Check product and destination breakdowns, export orders, USD/TWD and company revenue.', '查看產品及出口地分項、出口訂單、美元兌台幣和企業營收。'),
   invalidation: text('Revisit the scenario if estimates are dominated by the comparison base, currency or a shift in delivery timing.', '若變化主要來自比較基期、匯率或交貨時點，重新檢視情境。'),
   followThrough: text('Compare later export orders, industrial production and exporter revenue to test whether activity has changed.', '交叉核對後續出口訂單、工業生產與出口企業營收，確認營運是否改變。')
  }
 }
};

/** Attach the exact research copy to the event so historical snapshots stay reproducible. */
export function enrichOfficialEvent(event) {
 if (event.status === 'cancelled' || !Object.hasOwn(scenarios, event.market)) return event;
 const market = scenarios[event.market];
 if (!Object.hasOwn(market, event.kind)) return event;
 return {...event, scenario: {version: portfolioOutlookScenarioVersion, ...market[event.kind]}};
}
