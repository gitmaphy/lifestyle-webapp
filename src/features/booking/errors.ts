import { formatSlotLabel } from '@/lib/slots'
import { formatDayHeading } from './grid'
import type { SelectedSlot } from './selection'

export type BookingProblem = {
  message: string
  /** The slot that can't be booked any more; Review removes it so the member can try again. */
  dropIndex: number | null
}

// Hints raised by create_booking_group for one slot that can no longer be booked.
const SLOT_GONE = new Set(['slot_taken', 'blocked', 'in_past', 'unavailable'])

function readString(value: unknown, key: 'message' | 'hint'): string {
  if (typeof value !== 'object' || value === null) return ''
  const field: unknown = Reflect.get(value, key)
  return typeof field === 'string' ? field : ''
}

function describeSlot(slot: SelectedSlot, timeZone: string): string {
  return `${slot.resourceName}, ${formatDayHeading(slot.date)}, ${formatSlotLabel(slot.start, slot.end, timeZone)}`
}

/**
 * Turns a booking error into words. The database names slots by position ("Slot 2 …");
 * we name the court, date and time instead. Nothing is booked when any slot fails.
 */
export function describeBookingError(
  error: unknown,
  items: readonly SelectedSlot[],
  timeZone: string,
): BookingProblem {
  const message = readString(error, 'message')
  const hint = readString(error, 'hint')
  const match = /^Slot (\d+)\b:?\s*(.*)$/.exec(message)
  const index = match ? Number(match[1]) - 1 : -1
  const slot = index >= 0 ? items.at(index) : undefined

  if (hint === 'slot_taken' && slot) {
    return {
      message: `${describeSlot(slot, timeZone)} was just booked by someone else, so we removed it. Nothing was booked yet. Check your slots and confirm again.`,
      dropIndex: index,
    }
  }
  if (slot && match) {
    const reason = (match[2] ?? '').replace(/^is /, '').replace(/\.$/, '')
    return {
      message: `${describeSlot(slot, timeZone)} can’t be booked (${reason}). Nothing was booked yet.`,
      dropIndex: SLOT_GONE.has(hint) ? index : null,
    }
  }
  if (message !== '' && hint !== '')
    return { message: `${message} Nothing was booked.`, dropIndex: null }
  return {
    message: 'We couldn’t complete your booking. Nothing was booked. Please try again.',
    dropIndex: null,
  }
}
