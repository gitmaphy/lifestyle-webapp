import { useEffect } from 'react'
import { useTheme } from '@/app/theme/theme-context'
import { brandTokens } from '@/lib/brand-color'
import { useOrgSettings } from './hooks'

/**
 * Applies the company's brand colour (CLAUDE.md §6.6) while a club area is open. The tokens are
 * set on <html> so dialogs, menus and toasts (rendered outside the page) get them too, and are
 * removed when leaving the club. The colour is adjusted per theme to keep 4.5:1 contrast.
 */
export function BrandScope({ orgId }: { orgId: string }) {
  const settings = useOrgSettings(orgId)
  const { resolved } = useTheme()
  const brandColor = settings.data?.brandColor ?? null

  useEffect(() => {
    const tokens = brandColor ? brandTokens(brandColor, resolved) : null
    if (!tokens) return
    const root = document.documentElement.style
    root.setProperty('--primary', tokens.primary)
    root.setProperty('--primary-soft', tokens.primarySoft)
    return () => {
      root.removeProperty('--primary')
      root.removeProperty('--primary-soft')
    }
  }, [brandColor, resolved])

  return null
}
