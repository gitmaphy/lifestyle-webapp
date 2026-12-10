import { describe, expect, it } from 'vitest'
import { kindLabel, myStatusText, placesText } from './format'

describe('session format', () => {
  it('labels kinds', () => {
    expect(kindLabel('open_play')).toBe('Open play')
  })
  it('says how many places are left, in words', () => {
    expect(placesText({ capacity: 8, joined: 5, waitlisted: 0 })).toBe('3 of 8 places left')
    expect(placesText({ capacity: 1, joined: 0, waitlisted: 0 })).toBe('1 of 1 place left')
    expect(placesText({ capacity: 4, joined: 4, waitlisted: 0 })).toBe('Full')
    expect(placesText({ capacity: 4, joined: 4, waitlisted: 2 })).toBe('Full · 2 waiting')
  })
  it('says where the member stands', () => {
    expect(myStatusText({ myStatus: 'joined', myPlace: null })).toBe('You’re in')
    expect(myStatusText({ myStatus: 'waitlisted', myPlace: 1 })).toBe(
      'On the waitlist · next in line',
    )
    expect(myStatusText({ myStatus: 'waitlisted', myPlace: 3 })).toBe('On the waitlist · number 3')
    expect(myStatusText({ myStatus: null, myPlace: null })).toBeNull()
  })
})
