import { describe, expect, it } from 'vitest'
import { byCategory, changePercent, dailyNet, utilisationPercent } from './summary'

describe('report summaries', () => {
  it('works out court use and change', () => {
    expect(utilisationPercent(4, 20)).toBe(20)
    expect(utilisationPercent(1, 0)).toBe(0)
    expect(changePercent(150, 100)).toBe(50)
    expect(changePercent(5, 0)).toBeNull()
  })
  it('fills missing days with 0 and totals categories', () => {
    const rows = [
      { day: '2026-12-02', category: 'tennis', paid: 800, refunded: 150, net: 650, payments: 1 },
      { day: '2026-12-02', category: 'membership', paid: 900, refunded: 0, net: 900, payments: 1 },
    ]
    expect(dailyNet(rows, '2026-12-01', '2026-12-03')).toEqual([
      { day: '2026-12-01', net: 0 },
      { day: '2026-12-02', net: 1550 },
      { day: '2026-12-03', net: 0 },
    ])
    expect(byCategory(rows).map((r) => r.category)).toEqual(['membership', 'tennis'])
  })
})
