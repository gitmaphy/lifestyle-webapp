import type { ReactNode } from 'react'
import { usePageTitle } from '@/hooks/use-page-title'

/**
 * Page header row (CLAUDE.md §6.7): the page's single h1 and subtitle on the left, actions on
 * the right (wrapping under the title on phones). Content max width 1440px.
 */
export function AppPage({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}) {
  usePageTitle(title)
  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-4 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 data-route-focus tabIndex={-1} className="text-2xl leading-8 font-semibold">
            {title}
          </h1>
          {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>
      {children}
    </div>
  )
}
