import { addDays, format, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { formatSlotLabel, partOfDay, partOfDayLabel, type PartOfDay } from '@/lib/slots'
import type { DaySlot, SlotState } from './api'

export type Court = { id: string; name: string; facilityId: string; facilityName: string }

export type GridRow = {
  key: string
  start: Date
  end: Date
  label: string
  /** Lowest price in the row, for the time column. */
  fromPrice: number | null
  cells: Map<string, DaySlot>
}

export type GridGroup = { part: PartOfDay; label: string; rows: GridRow[] }

/** Courts in the order the database returned them. */
export function courtsOf(slots: readonly DaySlot[]): Court[] {
  const seen = new Map<string, Court>()
  for (const s of slots) {
    if (!seen.has(s.resourceId)) {
      seen.set(s.resourceId, {
        id: s.resourceId,
        name: s.resourceName,
        facilityId: s.facilityId,
        facilityName: s.facilityName,
      })
    }
  }
  return [...seen.values()]
}

/** One row per distinct time range, grouped Early Morning / Morning / Afternoon / Evening. */
export function buildGrid(slots: readonly DaySlot[], timeZone: string): GridGroup[] {
  const rows = new Map<string, GridRow>()
  for (const slot of slots) {
    const key = `${slot.start.toISOString()}|${slot.end.toISOString()}`
    let row = rows.get(key)
    if (!row) {
      row = {
        key,
        start: slot.start,
        end: slot.end,
        label: formatSlotLabel(slot.start, slot.end, timeZone),
        fromPrice: null,
        cells: new Map(),
      }
      rows.set(key, row)
    }
    row.cells.set(slot.resourceId, slot)
    if (slot.price !== null && (row.fromPrice === null || slot.price < row.fromPrice)) {
      row.fromPrice = slot.price
    }
  }
  const groups: GridGroup[] = []
  const sorted = [...rows.values()].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || a.end.getTime() - b.end.getTime(),
  )
  for (const row of sorted) {
    const part = partOfDay(Number(formatInTimeZone(row.start, timeZone, 'H')))
    const last = groups.at(-1)
    if (last?.part === part) last.rows.push(row)
    else groups.push({ part, label: partOfDayLabel(part), rows: [row] })
  }
  return groups
}

export function slotKey(slot: Pick<DaySlot, 'resourceId' | 'start'>): string {
  return `${slot.resourceId}|${slot.start.toISOString()}`
}

export function stateText(state: SlotState): string {
  switch (state) {
    case 'available':
      return 'available'
    case 'booked':
      return 'booked'
    case 'blocked':
      return 'closed for maintenance'
    case 'past':
      return 'already started'
    case 'unavailable':
      return 'not bookable'
  }
}

/** "Court 2, 9:00 to 10:00 AM, ₱265, available" (CLAUDE.md §6.5). */
export function cellLabel(
  slot: DaySlot,
  timeZone: string,
  money: (amount: number) => string,
  selected: boolean,
): string {
  const time = formatSlotLabel(slot.start, slot.end, timeZone).replace(' → ', ' to ')
  const price = slot.price !== null && slot.state === 'available' ? `, ${money(slot.price)}` : ''
  return `${slot.resourceName}, ${time}${price}, ${selected ? 'selected' : stateText(slot.state)}`
}

/** yyyy-MM-dd plus n days. */
export function shiftDate(date: string, days: number): string {
  return format(addDays(parseISO(date), days), 'yyyy-MM-dd')
}

/** "Thu, Dec 3" for a club date. */
export function formatDayHeading(date: string): string {
  return format(parseISO(date), 'EEE, MMM d')
}

/** Keeps a requested date inside [min, max]; falls back to min when it isn't a date. */
export function clampDate(date: string | null, min: string, max: string): string {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parseISO(date).getTime()))
    return min
  if (date < min) return min
  if (date > max) return max
  return date
}
