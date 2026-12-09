import { timeToMinutes } from '@/lib/slots'
import type { Audience, DayHours, PriceRule, Weekday } from './api'

export type PriceGap = { audience: Audience; weekday: Weekday; from: number; to: number }

/**
 * Open times with no facility-wide price, per audience. Members can't book unpriced time, so
 * the console warns about it. Court-only prices don't count: they cover one court.
 */
export function findPriceGaps(hours: readonly DayHours[], rules: readonly PriceRule[]): PriceGap[] {
  const gaps: PriceGap[] = []
  for (const audience of ['member', 'non_member'] as const) {
    for (const day of hours) {
      const open = timeToMinutes(day.openTime)
      const close = timeToMinutes(day.closeTime)
      if (open === null || close === null) continue
      const covered = rules
        .filter((r) => r.audience === audience && r.resourceId === null)
        .filter((r) => r.weekdays.includes(day.weekday))
        .map((r) => [timeToMinutes(r.startTime) ?? 0, timeToMinutes(r.endTime) ?? 0] as const)
        .sort((a, b) => a[0] - b[0])
      let cursor = open
      for (const [start, end] of covered) {
        if (end <= cursor) continue
        if (start > cursor)
          gaps.push({ audience, weekday: day.weekday, from: cursor, to: Math.min(start, close) })
        cursor = Math.max(cursor, end)
        if (cursor >= close) break
      }
      if (cursor < close) gaps.push({ audience, weekday: day.weekday, from: cursor, to: close })
    }
  }
  return gaps.filter((g) => g.to > g.from)
}
