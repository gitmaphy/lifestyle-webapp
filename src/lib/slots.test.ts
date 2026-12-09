import { describe, expect, it } from 'vitest'
import { formatSlotLabel, generateSlots, groupByPartOfDay, partOfDay, timeToMinutes } from './slots'

describe('generateSlots', () => {
  it('makes hourly slots in Manila time', () => {
    const slots = generateSlots({
      date: '2027-01-11',
      openTime: '06:00',
      closeTime: '22:00',
      slotMinutes: 60,
      timeZone: 'Asia/Manila',
    })
    expect(slots).toHaveLength(16)
    expect(slots[0]?.start.toISOString()).toBe('2027-01-10T22:00:00.000Z')
    expect(slots[0]?.label).toBe('6:00 → 7:00 AM')
    expect(slots.at(-1)?.label).toBe('9:00 → 10:00 PM')
  })

  it('leaves out a last slot that would run past closing', () => {
    const slots = generateSlots({
      date: '2027-01-11',
      openTime: '06:00',
      closeTime: '10:00',
      slotMinutes: 90,
      timeZone: 'Asia/Manila',
    })
    expect(slots.map((s) => s.label)).toEqual(['6:00 → 7:30 AM', '7:30 → 9:00 AM'])
  })

  it('runs until midnight', () => {
    const slots = generateSlots({
      date: '2027-01-11',
      openTime: '22:00',
      closeTime: '24:00',
      slotMinutes: 60,
      timeZone: 'Asia/Manila',
    })
    expect(slots.map((s) => s.label)).toEqual(['10:00 → 11:00 PM', '11:00 PM → 12:00 AM'])
    expect(slots[1]?.end.toISOString()).toBe('2027-01-11T16:00:00.000Z')
  })

  it('skips slots the clock change removes (New York, spring forward)', () => {
    const slots = generateSlots({
      date: '2027-03-14',
      openTime: '00:00',
      closeTime: '05:00',
      slotMinutes: 60,
      timeZone: 'America/New_York',
    })
    // Clocks jump from 2:00 to 3:00 AM that night, so the slots touching 2:00 are left out.
    expect(slots.map((s) => s.label)).toEqual([
      '12:00 → 1:00 AM',
      '3:00 → 4:00 AM',
      '4:00 → 5:00 AM',
    ])
    for (const slot of slots) expect(slot.end.getTime() - slot.start.getTime()).toBe(3_600_000)
  })

  it('returns nothing for bad input', () => {
    expect(
      generateSlots({
        date: '11/01/2027',
        openTime: '06:00',
        closeTime: '22:00',
        slotMinutes: 60,
        timeZone: 'Asia/Manila',
      }),
    ).toEqual([])
  })
})

describe('parts of the day', () => {
  it('uses the boundaries 8:00, 12:00 and 17:00', () => {
    expect([7, 8, 11, 12, 16, 17, 23].map(partOfDay)).toEqual([
      'early_morning',
      'morning',
      'morning',
      'afternoon',
      'afternoon',
      'evening',
      'evening',
    ])
  })

  it('groups slots in day order without empty groups', () => {
    const slots = generateSlots({
      date: '2027-01-11',
      openTime: '07:00',
      closeTime: '13:00',
      slotMinutes: 60,
      timeZone: 'Asia/Manila',
    })
    expect(groupByPartOfDay(slots).map((g) => [g.part, g.slots.length])).toEqual([
      ['early_morning', 1],
      ['morning', 4],
      ['afternoon', 1],
    ])
  })
})

describe('helpers', () => {
  it('reads times', () => {
    expect(timeToMinutes('06:30')).toBe(390)
    expect(timeToMinutes('24:00:00')).toBe(1440)
    expect(timeToMinutes('24:30')).toBeNull()
  })

  it('labels slots across noon with both periods', () => {
    expect(
      formatSlotLabel(
        new Date('2027-01-11T03:30:00Z'),
        new Date('2027-01-11T04:30:00Z'),
        'Asia/Manila',
      ),
    ).toBe('11:30 AM → 12:30 PM')
  })
})
