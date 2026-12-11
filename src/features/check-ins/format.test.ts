import { describe, expect, it } from 'vitest'
import type { CheckInStatus } from './api'
import { reasonText } from './format'

const s: CheckInStatus = {
  reason: null,
  planName: 'Gym annual',
  endsOn: '2026-11-30',
  visitsLeft: null,
  checkedInAt: new Date('2026-12-10T01:05:00Z'),
}

describe('check-in refusal text', () => {
  it('says why in plain words', () => {
    expect(reasonText('expired', s, 'Asia/Manila')).toBe('Their membership ended on Nov 30, 2026.')
    expect(reasonText('already_today', s, 'Asia/Manila')).toBe(
      'Already checked in today at 9:05 AM.',
    )
    expect(reasonText('no_gym', s, 'Asia/Manila')).toBe('Their plan doesn’t include the gym.')
  })
})
