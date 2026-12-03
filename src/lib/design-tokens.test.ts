import { describe, expect, it } from 'vitest'
import { initialsFrom } from '@/app/shell/initials'
import { trendDirection } from '@/components/ui/trend'
import { accessibleBrandColor, contrastRatio, parseHex } from './brand-color'
import { parseThemePreference, resolveTheme } from './theme'

describe('theme', () => {
  it('defaults to light for missing or unknown values', () => {
    expect(parseThemePreference(null)).toBe('light')
    expect(parseThemePreference('purple')).toBe('light')
    expect(parseThemePreference('dark')).toBe('dark')
  })

  it('resolves system from the device setting', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

/** Token pairs from CLAUDE.md §6.6 must meet WCAG 2.2 AA. */
describe('design token contrast', () => {
  const ratio = (a: string, b: string) => {
    const ca = parseHex(a)
    const cb = parseHex(b)
    if (!ca || !cb) throw new Error('bad colour')
    return contrastRatio(ca, cb)
  }

  it.each([
    ['light body text on canvas', '#0f172a', '#f4f6fa', 4.5],
    ['light muted text on canvas', '#5b6475', '#f4f6fa', 4.5],
    ['light muted text on surface', '#5b6475', '#ffffff', 4.5],
    ['light primary on surface', '#2563eb', '#ffffff', 4.5],
    ['light text on primary', '#ffffff', '#2563eb', 4.5],
    ['light danger on surface', '#b42318', '#ffffff', 4.5],
    ['light danger on danger-soft', '#b42318', '#fdecec', 4.5],
    ['light success on success-soft', '#166534', '#e8f6ec', 4.5],
    ['light warning on surface', '#b45309', '#ffffff', 4.5],
    ['light control border on surface', '#8a93a6', '#ffffff', 3],
    ['light chart-2 on surface', '#d97706', '#ffffff', 3],
    ['dark body text on canvas', '#e6eaf2', '#0b0f17', 4.5],
    ['dark muted text on surface', '#9aa4b5', '#131a24', 4.5],
    ['dark primary on surface', '#6b93f7', '#131a24', 4.5],
    ['dark text on primary', '#0b0f17', '#6b93f7', 4.5],
    ['dark danger on surface', '#f87171', '#131a24', 4.5],
    ['dark text on danger', '#0b0f17', '#f87171', 4.5],
    ['dark control border on surface', '#5f6b80', '#131a24', 3],
  ])('%s reaches %s', (_name, fg, bg, min) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(min)
  })
})

describe('accessibleBrandColor', () => {
  it('keeps a brand colour that already passes', () => {
    expect(accessibleBrandColor('#2563EB', 'light')).toEqual({ color: '#2563eb', adjusted: false })
  })

  it('darkens a light brand colour for the light theme until it passes', () => {
    const result = accessibleBrandColor('#4ade80', 'light')
    expect(result?.adjusted).toBe(true)
    const adjusted = parseHex(result?.color ?? '')
    const white = parseHex('#ffffff')
    if (!adjusted || !white) throw new Error('bad colour')
    expect(contrastRatio(adjusted, white)).toBeGreaterThanOrEqual(4.5)
  })

  it('rejects something that is not a colour', () => {
    expect(accessibleBrandColor('red; background:url(x)', 'light')).toBeNull()
  })
})

describe('trendDirection and initials', () => {
  it('classifies changes', () => {
    expect(trendDirection(3)).toBe('up')
    expect(trendDirection(-0.1)).toBe('down')
    expect(trendDirection(0)).toBe('flat')
  })

  it('builds avatar initials from an email', () => {
    expect(initialsFrom('member-a@example.test')).toBe('MA')
    expect(initialsFrom('super@example.test')).toBe('SU')
    expect(initialsFrom('')).toBe('?')
  })
})
