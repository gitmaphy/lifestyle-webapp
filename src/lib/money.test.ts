import { describe, expect, it } from 'vitest'
import { formatMoney } from './money'

describe('formatMoney', () => {
  it('formats in the club currency', () => {
    expect(formatMoney(265, 'PHP')).toBe('₱265.00')
    expect(formatMoney('1234.5', 'PHP')).toBe('₱1,234.50')
    expect(formatMoney(10, 'USD')).toBe('$10.00')
  })
})
