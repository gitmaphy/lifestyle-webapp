import { describe, expect, it } from 'vitest'
import type { PriceRule } from './api'
import { findPriceGaps } from './coverage'
import { formatMinutes, formatWeekdays } from './format'

const rule = (partial: Partial<PriceRule>): PriceRule => ({
  id: 'r',
  facilityId: 'f',
  resourceId: null,
  weekdays: [1, 2, 3, 4, 5, 6, 7],
  startTime: '06:00',
  endTime: '17:00',
  audience: 'member',
  pricePerHour: 200,
  label: null,
  ...partial,
})

describe('findPriceGaps', () => {
  const monday = [{ weekday: 1 as const, openTime: '06:00', closeTime: '22:00' }]

  it('finds open time with no price, per audience', () => {
    const gaps = findPriceGaps(monday, [
      rule({}),
      rule({ startTime: '17:00', endTime: '20:00' }),
      rule({ audience: 'non_member', endTime: '22:00' }),
    ])
    expect(gaps).toEqual([{ audience: 'member', weekday: 1, from: 20 * 60, to: 22 * 60 }])
  })

  it('ignores court-only prices and other days', () => {
    const gaps = findPriceGaps(monday, [
      rule({ endTime: '22:00', resourceId: 'court-1', audience: 'non_member' }),
      rule({ endTime: '22:00' }),
      rule({ weekdays: [2], audience: 'non_member', endTime: '22:00' }),
    ])
    expect(gaps).toEqual([{ audience: 'non_member', weekday: 1, from: 360, to: 1320 }])
  })

  it('handles midnight closing', () => {
    const gaps = findPriceGaps(
      [{ weekday: 6, openTime: '20:00', closeTime: '24:00' }],
      [
        rule({ weekdays: [6], startTime: '20:00', endTime: '24:00' }),
        rule({ weekdays: [6], audience: 'non_member', startTime: '20:00', endTime: '24:00' }),
      ],
    )
    expect(gaps).toEqual([])
  })
})

describe('formatting', () => {
  it('describes day sets', () => {
    expect(formatWeekdays([1, 2, 3, 4, 5, 6, 7])).toBe('Every day')
    expect(formatWeekdays([1, 2, 3, 4, 5])).toBe('Mon–Fri')
    expect(formatWeekdays([6, 7])).toBe('Sat, Sun')
    expect(formatWeekdays([1, 3, 4, 5])).toBe('Mon, Wed–Fri')
  })

  it('formats minutes as clock times', () => {
    expect(formatMinutes(360)).toBe('6:00 AM')
    expect(formatMinutes(750)).toBe('12:30 PM')
    expect(formatMinutes(1440)).toBe('12:00 AM')
  })
})
