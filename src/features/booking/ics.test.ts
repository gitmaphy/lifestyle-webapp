import { describe, expect, it } from 'vitest'
import { bookingIcs } from './ics'

describe('bookingIcs', () => {
  it('writes one event in UTC with escaped text and CRLF lines', () => {
    const ics = bookingIcs(
      {
        uid: 'b-1',
        title: 'Court 1, Pickleball Hall',
        location: 'Club A; Level 2',
        start: new Date('2026-12-12T01:00:00Z'),
        end: new Date('2026-12-12T02:00:00Z'),
      },
      new Date('2026-12-10T00:00:00.123Z'),
    )
    const lines = ics.split('\r\n')
    expect(lines).toContain('DTSTART:20261212T010000Z')
    expect(lines).toContain('DTEND:20261212T020000Z')
    expect(lines).toContain('DTSTAMP:20261210T000000Z')
    expect(lines).toContain('SUMMARY:Court 1\\, Pickleball Hall')
    expect(lines).toContain('LOCATION:Club A\\; Level 2')
    expect(lines).toContain('UID:b-1@lifestyle-club')
    expect(lines.at(0)).toBe('BEGIN:VCALENDAR')
  })
})
