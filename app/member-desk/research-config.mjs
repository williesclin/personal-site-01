/** @returns {{threshold:number,follow:string[]}} */
export function readResearchConfig(key){
 try{const s=JSON.parse(localStorage.getItem(key+'-research')||'{}');return {threshold:[10,20,30].includes(s.threshold)?s.threshold:20,follow:Array.isArray(s.follow)?s.follow.filter((x)=>typeof x==='string'&&/^(US|TW):[A-Z0-9.-]{1,12}$/.test(x)):[]}}
 catch{return {threshold:20,follow:[]}}
}
