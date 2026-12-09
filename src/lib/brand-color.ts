/**
 * Company brand colour (CLAUDE.md §6.6). A brand colour must reach 4.5:1 against the card
 * surface and against its own button text in each theme. If it doesn't, it is darkened (light
 * theme) or lightened (dark theme) until it does, and the adjusted value is what we use and show.
 */

export type Rgb = { r: number; g: number; b: number }

export const SURFACE = { light: '#ffffff', dark: '#131a24' } as const
export const ON_PRIMARY = { light: '#ffffff', dark: '#0b0f17' } as const
export const MIN_CONTRAST = 4.5

export function parseHex(hex: string): Rgb | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match?.[1]) return null
  const n = Number.parseInt(match[1], 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function toHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
}

function channel(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function mix(color: Rgb, target: Rgb, amount: number): Rgb {
  return {
    r: color.r + (target.r - color.r) * amount,
    g: color.g + (target.g - color.g) * amount,
    b: color.b + (target.b - color.b) * amount,
  }
}

function passes(color: Rgb, theme: 'light' | 'dark'): boolean {
  const surface = parseHex(theme === 'light' ? SURFACE.light : SURFACE.dark)
  const text = parseHex(theme === 'light' ? ON_PRIMARY.light : ON_PRIMARY.dark)
  if (!surface || !text) return false
  return contrastRatio(color, surface) >= MIN_CONTRAST && contrastRatio(color, text) >= MIN_CONTRAST
}

export type BrandColorResult = { color: string; adjusted: boolean }

/** Returns an accessible version of `hex` for the theme, or null if `hex` isn't a colour. */
export function accessibleBrandColor(
  hex: string,
  theme: 'light' | 'dark',
): BrandColorResult | null {
  const base = parseHex(hex)
  if (!base) return null
  if (passes(base, theme)) return { color: toHex(base), adjusted: false }

  const target = theme === 'light' ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 }
  for (let step = 1; step <= 100; step++) {
    // Test the rounded colour that will actually be stored and shown.
    const candidate = parseHex(toHex(mix(base, target, step / 100)))
    if (candidate && passes(candidate, theme)) return { color: toHex(candidate), adjusted: true }
  }
  return null
}

export type BrandTokens = { primary: string; primarySoft: string }

/**
 * CSS token values for a company brand colour in one theme: the accessible primary and a soft
 * tint of it for active nav and selected rows. Null when `hex` isn't a colour.
 */
export function brandTokens(hex: string, theme: 'light' | 'dark'): BrandTokens | null {
  const result = accessibleBrandColor(hex, theme)
  const primary = result ? parseHex(result.color) : null
  const surface = parseHex(theme === 'light' ? SURFACE.light : SURFACE.dark)
  if (!result || !primary || !surface) return null
  // Same strength as the default tokens: 10% over white (light), 25% over the dark surface.
  const soft = parseHex(toHex(mix(surface, primary, theme === 'light' ? 0.1 : 0.25)))
  if (!soft) return null
  // Active nav items show the brand colour on the tint, so that pair needs 4.5:1 too.
  const target = theme === 'light' ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 }
  let color = primary
  for (let step = 1; contrastRatio(color, soft) < MIN_CONTRAST && step <= 100; step++) {
    color = parseHex(toHex(mix(primary, target, step / 100))) ?? color
  }
  return { primary: toHex(color), primarySoft: toHex(soft) }
}
