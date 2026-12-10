import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'

/**
 * Booking slots for one day, in the club's time zone (CLAUDE.md §6.2). Display only: the
 * database checks hours and computes prices when a booking is made.
 */
export type PartOfDay = 'early_morning' | 'morning' | 'afternoon' | 'evening'

export type Slot = {
  start: Date
  end: Date
  /** "9:00 → 10:00 AM", or "11:30 AM → 12:30 PM" when the slot crosses noon. */
  label: string
  partOfDay: PartOfDay
}

/** Hours that start each part of the day [Confirm ISS-017]. */
export const PART_OF_DAY_STARTS: Readonly<Record<PartOfDay, number>> = {
  early_morning: 0,
  morning: 8,
  afternoon: 12,
  evening: 17,
}

export const PART_OF_DAY_LABELS: Readonly<Record<PartOfDay, string>> = {
  early_morning: 'Early Morning',
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
}

export function partOfDayLabel(part: PartOfDay): string {
  switch (part) {
    case 'early_morning':
      return PART_OF_DAY_LABELS.early_morning
    case 'morning':
      return PART_OF_DAY_LABELS.morning
    case 'afternoon':
      return PART_OF_DAY_LABELS.afternoon
    case 'evening':
      return PART_OF_DAY_LABELS.evening
  }
}

export function partOfDay(hour: number): PartOfDay {
  if (hour < PART_OF_DAY_STARTS.morning) return 'early_morning'
  if (hour < PART_OF_DAY_STARTS.afternoon) return 'morning'
  if (hour < PART_OF_DAY_STARTS.evening) return 'afternoon'
  return 'evening'
}

/** "HH:mm" or "HH:mm:ss" → minutes after midnight ("24:00" = 1440). */
export function timeToMinutes(time: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(time.length === 8 ? time.slice(0, 5) : time)
  if (!match?.[1] || !match[2]) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 24 || minutes > 59 || (hours === 24 && minutes > 0)) return null
  return hours * 60 + minutes
}

function wallClock(date: string, minutes: number): string {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return `${date}T${h}:${m}:00`
}

export function formatSlotLabel(start: Date, end: Date, timeZone: string): string {
  const startPeriod = formatInTimeZone(start, timeZone, 'a')
  const endPeriod = formatInTimeZone(end, timeZone, 'a')
  const startText =
    startPeriod === endPeriod
      ? formatInTimeZone(start, timeZone, 'h:mm')
      : formatInTimeZone(start, timeZone, 'h:mm a')
  return `${startText} → ${formatInTimeZone(end, timeZone, 'h:mm a')}`
}

/**
 * Whole slots from opening to closing. A slot that doesn't fit before closing is left out, and
 * so is any slot whose real length differs from slotMinutes (clocks changing that night).
 */
export function generateSlots({
  date,
  openTime,
  closeTime,
  slotMinutes,
  timeZone,
}: {
  date: string
  openTime: string
  closeTime: string
  slotMinutes: number
  timeZone: string
}): Slot[] {
  const open = timeToMinutes(openTime)
  const close = timeToMinutes(closeTime)
  if (open === null || close === null || slotMinutes <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return []
  const nextDay = formatInTimeZone(
    new Date(fromZonedTime(`${date}T12:00:00`, timeZone).getTime() + 24 * 3600 * 1000),
    timeZone,
    'yyyy-MM-dd',
  )
  const toDate = (minutes: number) =>
    minutes >= 1440
      ? fromZonedTime(wallClock(nextDay, minutes - 1440), timeZone)
      : fromZonedTime(wallClock(date, minutes), timeZone)

  const slots: Slot[] = []
  for (let from = open; from + slotMinutes <= close; from += slotMinutes) {
    const start = toDate(from)
    const end = toDate(from + slotMinutes)
    if (end.getTime() - start.getTime() !== slotMinutes * 60 * 1000) continue
    // Both wall-clock times must exist (not skipped by a clock change).
    const local = (d: Date) => formatInTimeZone(d, timeZone, "yyyy-MM-dd'T'HH:mm:ss")
    const endWall =
      from + slotMinutes >= 1440
        ? wallClock(nextDay, from + slotMinutes - 1440)
        : wallClock(date, from + slotMinutes)
    if (local(start) !== wallClock(date, from) || local(end) !== endWall) continue
    slots.push({
      start,
      end,
      label: formatSlotLabel(start, end, timeZone),
      partOfDay: partOfDay(Math.floor(from / 60)),
    })
  }
  return slots
}

/** Slots grouped by part of day, in day order, leaving out empty groups. */
export function groupByPartOfDay(slots: readonly Slot[]): { part: PartOfDay; slots: Slot[] }[] {
  const order: PartOfDay[] = ['early_morning', 'morning', 'afternoon', 'evening']
  return order
    .map((part) => ({ part, slots: slots.filter((s) => s.partOfDay === part) }))
    .filter((group) => group.slots.length > 0)
}
