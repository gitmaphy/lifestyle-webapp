import { describe, expect, it } from 'vitest'
import { staffBookingErrorText } from './staff-errors'

describe('staffBookingErrorText', () => {
  it('names the time instead of the slot number', () => {
    expect(
      staffBookingErrorText({
        message: 'Slot 1 was just booked by someone else.',
        hint: 'slot_taken',
      }),
    ).toBe('This time was just booked by someone else. Nothing changed.')
    expect(
      staffBookingErrorText({ message: 'Slot 1: This time has no price.', hint: 'unpriced' }),
    ).toBe('This time has no price. Nothing changed.')
  })

  it('falls back to a generic message for unexpected errors', () => {
    expect(staffBookingErrorText(new Error('network'))).toBe(
      'We couldn’t save this. Nothing changed. Please try again.',
    )
  })
})
