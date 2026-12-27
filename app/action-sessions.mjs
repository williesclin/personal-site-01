import {MARKET_ZONES,OFFICIAL_EXCHANGE_EVENTS} from './four-market-calendar-data.mjs';

// Same coverage as private.portfolio_us_session, 20261220022400_stock_close_audit.sql.
// Never infer an exchange closure from missing observations.
const holidays=new Set([
   '2023-01-02','2023-01-16','2023-02-20','2023-04-07','2023-05-29','2023-06-19','2023-07-04','2023-09-04','2023-11-23','2023-12-25',
   '2024-01-01','2024-01-15','2024-02-19','2024-03-29','2024-05-27','2024-06-19','2024-07-04','2024-09-02','2024-11-28','2024-12-25',
   '2025-01-01','2025-01-09','2025-01-20','2025-02-17','2025-04-18','2025-05-26','2025-06-19','2025-07-04','2025-09-01','2025-11-27','2025-12-25',
   '2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25',
   '2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24',
   '2028-01-17','2028-02-21','2028-04-14','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25'
]);
const earlyCloses=new Map(OFFICIAL_EXCHANGE_EVENTS.filter(x=>x.market==='US'&&x.at).map(x=>[x.localDate,x.at]));
const ny=new Intl.DateTimeFormat('en-US',{timeZone:MARKET_ZONES.US,hour:'2-digit',hourCycle:'h23'});

export function usSessionClose(day){
 if(day<'2023-01-01'||day>'2028-12-31')return undefined; // calendar not covered
 const noon=Date.parse(day+'T12:00:00Z');
 if([0,6].includes(new Date(noon).getUTCDay())||holidays.has(day))return null;
 if(earlyCloses.has(day))return Date.parse(earlyCloses.get(day));
 // The offset at noon UTC is the closing offset on a US trading day.
 return noon+(16-Number(ny.format(noon)))*3600000;
}
export function firstSession(day,closeFor=usSessionClose){
 for(let i=0;i<10;i++){
  const close=closeFor(day);
  if(close===undefined)return null;
  if(Number.isFinite(close))return {day,close};
  day=new Date(Date.parse(day+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 }
 return null;
}
