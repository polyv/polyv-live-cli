/**
 * @fileoverview Calendar dates in the machine's local time zone
 *
 * The API takes day filters such as `startDay=2026-12-01` and matches them
 * against the server's own calendar, which is the one the caller lives in.
 * `Date#toISOString()` gives the UTC calendar instead, so between midnight and
 * 08:00 in UTC+8 it names the day before. Use these helpers wherever a day is
 * sent to the API or shown to the user.
 */

/**
 * Formats a date as `YYYY-MM-DD` in the local time zone
 *
 * @param date The date to format; defaults to now
 * @returns The local calendar date
 */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the local calendar date that lies a number of days before another one.
 * The hour is kept, so a 24-hour step is not lost or doubled at a daylight-saving change.
 *
 * @param date The date to count back from; defaults to now
 * @param days How many days back
 * @returns The local calendar date `days` before `date`
 */
export function localDateDaysAgo(days: number, date: Date = new Date()): string {
  const earlier = new Date(date.getTime());
  earlier.setDate(earlier.getDate() - days);
  return toLocalDateString(earlier);
}
