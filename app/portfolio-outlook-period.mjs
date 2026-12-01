function shiftDays(day, offset) {
 const date = new Date(`${day}T00:00:00Z`);
 date.setUTCDate(date.getUTCDate() + offset);
 return date.toISOString().slice(0, 10);
}

export function outlookPeriod(day, horizon) {
 if (horizon === 'today') return {start: day, end: day};
 const start = shiftDays(day, 1);
 if (horizon === 'ten') return {start, end: shiftDays(day, 10)};

 const date = new Date(`${day}T00:00:00Z`);
 const nextMonthEnd = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 2, 0));
 nextMonthEnd.setUTCDate(Math.min(nextMonthEnd.getUTCDate(), date.getUTCDate()));
 return {start, end: nextMonthEnd.toISOString().slice(0, 10)};
}
