import { describe, expect, it } from 'vitest'
import { clubTimeToDate, clubToday, formatClubRange } from './zoned-time'

describe('club time', () => {
  it('reads times in the club time zone, not the device one', () => {
    expect(clubTimeToDate('2027-01-10', '08:00', 'Asia/Manila')?.toISOString()).toBe(
      '2027-01-10T00:00:00.000Z',
    )
    expect(clubTimeToDate('2027-07-01', '08:00', 'Europe/London')?.toISOString()).toBe(
      '2027-07-01T07:00:00.000Z',
    )
  })

  it('rejects incomplete input', () => {
    expect(clubTimeToDate('', '08:00', 'Asia/Manila')).toBeNull()
    expect(clubTimeToDate('2027-01-10', '8', 'Asia/Manila')).toBeNull()
  })

  it('gives today in the club time zone', () => {
    expect(clubToday('Asia/Manila', new Date('2027-01-09T17:30:00Z'))).toBe('2027-01-10')
  })

  it('formats ranges on one day and across days', () => {
    const start = new Date('2027-01-10T00:00:00Z')
    expect(formatClubRange(start, new Date('2027-01-10T04:00:00Z'), 'Asia/Manila')).toBe(
      'Sun, Jan 10, 8:00 AM → 12:00 PM',
    )
    expect(formatClubRange(start, new Date('2027-01-11T04:00:00Z'), 'Asia/Manila')).toBe(
      'Sun, Jan 10, 8:00 AM → Mon, Jan 11, 12:00 PM',
    )
  })
})
