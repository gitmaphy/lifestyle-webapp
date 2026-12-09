import { describe, expect, it } from 'vitest'
import { brandTokens, contrastRatio, parseHex, SURFACE } from './brand-color'

function ratio(a: string, b: string): number {
  const x = parseHex(a)
  const y = parseHex(b)
  if (!x || !y) throw new Error('bad colour')
  return contrastRatio(x, y)
}

describe('brandTokens (contrast guard)', () => {
  it('keeps a colour that already passes', () => {
    expect(brandTokens('#1D4ED8', 'light')?.primary).toBe('#1d4ed8')
  })

  it.each(['#FFE600', '#22C55E', '#F97316', '#A3E635'])(
    'darkens %s until it reaches 4.5:1 on white',
    (hex) => {
      const tokens = brandTokens(hex, 'light')
      expect(tokens).not.toBeNull()
      expect(tokens?.primary).not.toBe(hex.toLowerCase())
      expect(ratio(tokens?.primary ?? '', SURFACE.light)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each(['#1E3A8A', '#14532D', '#000000'])(
    'lightens %s until it reaches 4.5:1 on the dark surface',
    (hex) => {
      const tokens = brandTokens(hex, 'dark')
      expect(ratio(tokens?.primary ?? '', SURFACE.dark)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each([
    ['#16a34a', 'light'],
    ['#FFE600', 'light'],
    ['#2563EB', 'dark'],
    ['#7C3AED', 'dark'],
  ] as const)('keeps %s readable on its soft tint (%s)', (hex, theme) => {
    const tokens = brandTokens(hex, theme)
    expect(ratio(tokens?.primary ?? '', tokens?.primarySoft ?? '')).toBeGreaterThanOrEqual(4.5)
    expect(
      ratio(theme === 'light' ? '#0f172a' : '#e6eaf2', tokens?.primarySoft ?? ''),
    ).toBeGreaterThanOrEqual(4.5)
  })

  it('rejects things that are not colours', () => {
    expect(brandTokens('green', 'light')).toBeNull()
    expect(brandTokens('#12345', 'light')).toBeNull()
  })
})
