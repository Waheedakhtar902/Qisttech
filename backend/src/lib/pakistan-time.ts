/** Pakistan is UTC+5 all year (no daylight saving). Due dates and reminders follow its calendar. */
const OFFSET_MS = 5 * 3_600_000;
const DAY_MS = 24 * 3_600_000;

/** The calendar date in Pakistan at `at`, as midnight UTC (how Postgres DATE columns are read). */
export function pakistanDate(at: Date): Date {
  return new Date(Math.floor((at.getTime() + OFFSET_MS) / DAY_MS) * DAY_MS);
}

/** Hour of the day in Pakistan, 0–23. */
export function pakistanHour(at: Date): number {
  return new Date(at.getTime() + OFFSET_MS).getUTCHours();
}

/** Whole days from date `from` to date `to` (both midnight UTC). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}
