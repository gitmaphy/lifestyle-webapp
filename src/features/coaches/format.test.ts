import { describe, expect, it } from 'vitest'
import { clock, lessonLength, weekdayName } from './format'

describe('coach format', () => {
  it('names weekdays (ISO, Monday = 1)', () => {
    expect(weekdayName(1)).toBe('Mon')
    expect(weekdayName(7)).toBe('Sun')
  })
  it('writes club clock times', () => {
    expect(clock('08:00')).toBe('8:00 AM')
    expect(clock('12:30')).toBe('12:30 PM')
    expect(clock('00:00')).toBe('12:00 AM')
  })
  it('writes lesson lengths', () => {
    expect(lessonLength(30)).toBe('30 minutes')
    expect(lessonLength(60)).toBe('1 hour')
    expect(lessonLength(90)).toBe('1.5 hours')
    expect(lessonLength(120)).toBe('2 hours')
  })
})
