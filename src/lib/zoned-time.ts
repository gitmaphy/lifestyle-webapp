import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'

/**
 * Club-time helpers. Times are stored as timestamptz; people enter and read them in the club's
 * time zone (CLAUDE.md §3), whatever time zone their own device uses.
 */
export function clubTimeToDate(date: string, time: string, timeZone: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const result = fromZonedTime(`${date}T${time}:00`, timeZone)
  return Number.isNaN(result.getTime()) ? null : result
}

/** Today's date in the club's time zone, as yyyy-MM-dd (for date inputs). */
export function clubToday(timeZone: string, now: Date = new Date()): string {
  return formatInTimeZone(now, timeZone, 'yyyy-MM-dd')
}

/** "Sun, Jan 10, 8:00 AM → 12:00 PM", or both dates when the range spans days. */
export function formatClubRange(start: Date, end: Date, timeZone: string): string {
  const day = (d: Date) => formatInTimeZone(d, timeZone, 'EEE, MMM d')
  const time = (d: Date) => formatInTimeZone(d, timeZone, 'h:mm a')
  return day(start) === day(end)
    ? `${day(start)}, ${time(start)} → ${time(end)}`
    : `${day(start)}, ${time(start)} → ${day(end)}, ${time(end)}`
}
