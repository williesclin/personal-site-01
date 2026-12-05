export const memberReportKinds = /** @type {const} */ (['stock','fund','market']);

/** @param {string} search */
export function memberReportType(search) {
 const type=new URLSearchParams(search).get('reportType');
 return memberReportKinds.find(kind=>kind===type)??'all';
}

/** @param {number} selected @param {number} target @param {{published:number,excludedHoldings:number}|undefined} availability */
export function memberReportShortfall(selected,target,availability) {
 if(selected>=target||!availability) return null;
 const {published,excludedHoldings}=availability;
 if (![published,excludedHoldings].every(value=>Number.isSafeInteger(value)&&value>=0)
  || excludedHoldings>published || selected>published-excludedHoldings) return null;
 const eligible=published-excludedHoldings;
 const unfilledByPool=Math.max(target-published,0);
 const unfilledByHoldings=Math.max(Math.min(target,published)-eligible,0);
 const awaitingSelection=Math.min(target,eligible)-selected;
 return {unfilledByPool,unfilledByHoldings,awaitingSelection};
}
