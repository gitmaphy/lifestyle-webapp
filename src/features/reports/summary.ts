import { addDays, format, parseISO } from 'date-fns'
import type { CourtRow, RevenueRow } from './api'

/** Percent of open hours that were booked or held, 0 when nothing was open. */
export function utilisationPercent(used: number, open: number): number {
  return open > 0 ? Math.round((used / open) * 1000) / 10 : 0
}

/** Percent change vs the previous period; null when there is nothing to compare with. */
export function changePercent(current: number, previous: number): number | null {
  if (previous === 0) return null
  return Math.round(((current - previous) / previous) * 1000) / 10
}

/** One row per day in the range (missing days are 0), for the revenue chart. */
export function dailyNet(
  rows: RevenueRow[],
  from: string,
  to: string,
): { day: string; net: number }[] {
  const byDay = new Map<string, number>()
  for (const r of rows) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.net)
  const out: { day: string; net: number }[] = []
  for (let d = parseISO(from); format(d, 'yyyy-MM-dd') <= to; d = addDays(d, 1)) {
    const key = format(d, 'yyyy-MM-dd')
    out.push({ day: key, net: Math.round((byDay.get(key) ?? 0) * 100) / 100 })
  }
  return out
}

/** Totals per category (sport or membership) across the range. */
export function byCategory(
  rows: RevenueRow[],
): { category: string; paid: number; refunded: number; net: number; payments: number }[] {
  const map = new Map<string, { paid: number; refunded: number; net: number; payments: number }>()
  for (const r of rows) {
    const t = map.get(r.category) ?? { paid: 0, refunded: 0, net: 0, payments: 0 }
    t.paid += r.paid
    t.refunded += r.refunded
    t.net += r.net
    t.payments += r.payments
    map.set(r.category, t)
  }
  return [...map.entries()]
    .map(([category, t]) => ({ category, ...t }))
    .sort((a, b) => b.net - a.net)
}

/** Court use per sport, for the dashboard progress list. */
export function courtUseBySport(rows: CourtRow[]): { sport: string; used: number; open: number }[] {
  const map = new Map<string, { used: number; open: number }>()
  for (const r of rows) {
    const t = map.get(r.facilityType) ?? { used: 0, open: 0 }
    t.used += r.usedHours
    t.open += r.openHours
    map.set(r.facilityType, t)
  }
  return [...map.entries()].map(([sport, t]) => ({ sport, ...t }))
}
