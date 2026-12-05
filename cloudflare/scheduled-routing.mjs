export const OPERATIONS_CRON = '5,20,35 8,9,23 * * *';
export const VALUATION_BATCH_CRON = '0,5,10,15,20,25,30,35,40,45,50,55 8,9,10 * * *';
// Leave 09:35 UTC daily collection on its own existing trigger.
export const COLLECTION_AND_LEARNING_CRON = '0,5,7,10,15,20,22,25,30,35,37,40,45,50,55 * * * *';

const previousSchedules = {
 '5 8,9 * * *': 'valuation',
 '35 9 * * *': 'daily-collection',
 '20 23 * * 1-5': 'action-learning',
};

// The account's Cron Trigger quota is shared with other Workers. Route the
// established operating times through one trigger, all in UTC.
export function scheduledOperation(cron, at) {
 if (Object.hasOwn(previousSchedules, cron)) return previousSchedules[cron];
 if (cron === VALUATION_BATCH_CRON) return 'valuation-batch';
 const minute = at.getUTCMinutes();
 const hour = at.getUTCHours();
 const weekday = at.getUTCDay();
 if (cron === COLLECTION_AND_LEARNING_CRON) {
  if ([7,22,37].includes(minute)) return 'official-news';
  if (minute===20 && hour===23 && weekday>=1 && weekday<=5) return 'action-learning';
  if (minute%5===0 && [8,9,10].includes(hour)) return 'valuation-batch';
  return null;
 }
 if (cron !== OPERATIONS_CRON) return null;
 if (minute === 5 && (hour === 8 || hour === 9)) return 'valuation';
 if (minute === 35 && hour === 9) return 'daily-collection';
 if (minute === 20 && hour === 23 && weekday >= 1 && weekday <= 5) return 'action-learning';
 return null;
}
