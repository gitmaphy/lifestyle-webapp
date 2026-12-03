export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'lc-theme'

/**
 * Default theme: light, because every approved reference is light (CLAUDE.md §6.6).
 * CLAUDE.md §6.1 still marks the console default as [Confirm]; changing it is this one constant
 * (plus the same default in public/theme-init.js).
 */
export const DEFAULT_THEME: ThemePreference = 'light'

export function parseThemePreference(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' || value === 'system' ? value : DEFAULT_THEME
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  switch (preference) {
    case 'light':
      return 'light'
    case 'dark':
      return 'dark'
    case 'system':
      return systemPrefersDark ? 'dark' : 'light'
  }
}
