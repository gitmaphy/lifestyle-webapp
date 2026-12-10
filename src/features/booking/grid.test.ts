import { describe, expect, it } from 'vitest'
import type { DaySlot } from './api'
import { buildGrid, cellLabel, clampDate, courtsOf, formatDayHeading, shiftDate } from './grid'

const tz = 'Asia/Manila'
const at = (h: number) => new Date(`2027-01-11T${String(h).padStart(2, '0')}:00:00+08:00`)
const slot = (court: number, h: number, partial: Partial<DaySlot> = {}): DaySlot => ({
  resourceId: `court-${String(court)}`,
  resourceName: `Court ${String(court)}`,
  facilityId: 'fac-1',
  facilityName: 'Hall',
  start: at(h),
  end: at(h + 1),
  price: 265,
  state: 'available',
  ...partial,
})

describe('buildGrid', () => {
  it('groups rows by part of day with the lowest price per row', () => {
    const groups = buildGrid(
      [slot(1, 7), slot(2, 7, { price: 150 }), slot(1, 8), slot(1, 12), slot(1, 17), slot(2, 6)],
      tz,
    )
    expect(groups.map((g) => g.label)).toEqual(['Early Morning', 'Morning', 'Afternoon', 'Evening'])
    expect(groups[0]?.rows.map((r) => r.label)).toEqual(['6:00 → 7:00 AM', '7:00 → 8:00 AM'])
    expect(groups[0]?.rows[1]?.fromPrice).toBe(150)
    expect(groups[0]?.rows[0]?.cells.has('court-1')).toBe(false)
  })

  it('keeps courts in database order', () => {
    expect(courtsOf([slot(2, 7), slot(1, 7), slot(2, 8)]).map((c) => c.name)).toEqual([
      'Court 2',
      'Court 1',
    ])
  })
})

describe('cellLabel', () => {
  const money = (n: number) => `₱${String(n)}`
  it('names court, time, price and state', () => {
    expect(cellLabel(slot(2, 9), tz, money, false)).toBe(
      'Court 2, 9:00 to 10:00 AM, ₱265, available',
    )
    expect(cellLabel(slot(2, 9), tz, money, true)).toBe('Court 2, 9:00 to 10:00 AM, ₱265, selected')
    expect(cellLabel(slot(1, 11, { state: 'booked' }), tz, money, false)).toBe(
      'Court 1, 11:00 AM to 12:00 PM, booked',
    )
  })
})

describe('dates', () => {
  it('moves, formats and clamps club dates', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01')
    expect(formatDayHeading('2026-12-03')).toBe('Thu, Dec 3')
    expect(clampDate('2026-12-01', '2026-12-03', '2026-12-17')).toBe('2026-12-03')
    expect(clampDate('2027-01-01', '2026-12-03', '2026-12-17')).toBe('2026-12-17')
    expect(clampDate('junk', '2026-12-03', '2026-12-17')).toBe('2026-12-03')
    expect(clampDate('2026-12-05', '2026-12-03', '2026-12-17')).toBe('2026-12-05')
  })
})
