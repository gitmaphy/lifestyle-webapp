import { describe, expect, it } from 'vitest'
import { describeFacilityError, FacilityAccessError, parseRange } from './api'

describe('parseRange', () => {
  it('reads Postgres tstzrange text', () => {
    expect(parseRange('["2027-01-10 00:00:00+00","2027-01-10 04:00:00+00")')).toEqual({
      start: new Date('2027-01-10T00:00:00Z'),
      end: new Date('2027-01-10T04:00:00Z'),
    })
  })

  it('returns null for unbounded or broken ranges', () => {
    expect(parseRange('empty')).toBeNull()
    expect(parseRange('["2027-01-10 00:00:00+00",)')).toBeNull()
  })
})

describe('describeFacilityError', () => {
  it('explains overlaps, duplicates and permissions', () => {
    expect(describeFacilityError({ code: '23P01' })).toMatch(/overlaps another block/)
    expect(describeFacilityError({ code: '23505' })).toMatch(/already used/)
    expect(describeFacilityError(new FacilityAccessError())).toMatch(/owner or admins/)
    expect(describeFacilityError(new Error('offline'))).toMatch(/connection/)
  })
})
