export const OPERATIONS_CRON = '5,20,35 8,9,23 * * *';

const previousSchedules = {
 '5 8,9 * * *': 'valuation',
 '35 9 * * *': 'daily-collection',
 '20 23 * * 1-5': 'action-learning',
};

// The account's Cron Trigger quota is shared with other Workers. Route the
// established operating times through one trigger, all in UTC.
export function scheduledOperation(cron, at) {
 if (Object.hasOwn(previousSchedules, cron)) return previousSchedules[cron];
 if (cron !== OPERATIONS_CRON) return null;
 const minute = at.getUTCMinutes();
 const hour = at.getUTCHours();
 const weekday = at.getUTCDay();
 if (minute === 5 && (hour === 8 || hour === 9)) return 'valuation';
 if (minute === 35 && hour === 9) return 'daily-collection';
 if (minute === 20 && hour === 23 && weekday >= 1 && weekday <= 5) return 'action-learning';
 return null;
}
