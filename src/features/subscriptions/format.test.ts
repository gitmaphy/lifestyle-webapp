import { describe, expect, it } from 'vitest'
import { nextPeriod } from './period'
import { dueLabel, dueState } from './format'
import { format } from 'date-fns'

const day = (d: Date) => format(d, 'yyyy-MM-dd')

describe('dueState / dueLabel', () => {
  it('shows paid, due soon, due today and overdue in words', () => {
    expect(dueState(null)).toBe('none')
    expect(dueLabel(30)).toBe('Paid')
    expect(dueLabel(7)).toBe('Due in 7 days')
    expect(dueLabel(1)).toBe('Due in 1 day')
    expect(dueLabel(0)).toBe('Due today')
    expect(dueLabel(-1)).toBe('1 day overdue')
    expect(dueLabel(-12)).toBe('12 days overdue')
  })
})

describe('nextPeriod (matches the database)', () => {
  it('starts on the payment day when never paid', () => {
    const p = nextPeriod(null, '2026-12-11', 'monthly')
    expect([day(p.from), day(p.to)]).toEqual(['2026-12-11', '2027-01-10'])
  })
  it('continues the day after paid until', () => {
    const p = nextPeriod('2026-12-31', '2026-12-20', 'quarterly')
    expect([day(p.from), day(p.to)]).toEqual(['2027-01-01', '2027-03-31'])
    const y = nextPeriod('2026-12-31', '2026-12-20', 'annual')
    expect(day(y.to)).toBe('2027-12-31')
  })
})
