import { describe, expect, it } from 'vitest'
import { limitReachedMessage } from './limit-errors'

describe('limitReachedMessage', () => {
  it.each([
    ['org_coach_limit_reached', /coach limit/],
    ['org_court_limit_reached', /courts and areas/],
    ['org_lesson_type_limit_reached', /lesson type limit/],
  ])('explains %s', (hint, text) => {
    expect(limitReachedMessage({ code: 'P0001', hint })).toMatch(text)
  })

  it('returns null for other errors', () => {
    expect(limitReachedMessage({ code: '23505' })).toBeNull()
    expect(limitReachedMessage(null)).toBeNull()
  })
})
