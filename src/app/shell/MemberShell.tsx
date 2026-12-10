import type { ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'
import type { NavItem } from './nav'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'

/**
 * Member app shell (CLAUDE.md §6.3): mobile-first. Bottom tab bar on phones, sidebar on desktop,
 * club logo (or initial) and name at the top; the brand colour comes from <BrandScope>.
 */
export function MemberShell({
  clubName,
  logoUrl = null,
  nav,
  notifications,
}: {
  clubName: string
  notifications?: ReactNode
  logoUrl?: string | null
  nav: NavItem[]
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-border bg-surface px-4">
        {logoUrl ? (
          // Decorative: the club name is written right next to it.
          <img
            src={logoUrl}
            alt=""
            width={32}
            height={32}
            className="size-8 rounded-control object-contain"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-8 items-center justify-center rounded-control bg-primary text-xs font-bold text-primary-foreground"
          >
            {clubName.slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="min-w-0 flex-1 truncate font-semibold">{clubName}</span>
        {notifications}
        <ThemeToggle />
        <UserMenu />
      </header>

      <div className="flex flex-1">
        <nav
          aria-label="Club"
          className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-56 shrink-0 border-r border-border bg-surface p-3 md:block"
        >
          <ul className="flex flex-col gap-1">
            {nav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  {...(item.end ? { end: true } : {})}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-control px-3 text-sm',
                      isActive
                        ? 'bg-primary-soft font-medium text-primary'
                        : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
                    )
                  }
                >
                  <item.icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-20 focus:outline-none md:pb-0">
          <Outlet />
        </main>
      </div>

      <nav
        aria-label="Club"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul
          className="grid"
          style={{ gridTemplateColumns: `repeat(${String(nav.length)}, minmax(0, 1fr))` }}
        >
          {nav.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                {...(item.end ? { end: true } : {})}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs',
                    isActive ? 'font-medium text-primary' : 'text-muted-foreground',
                  )
                }
              >
                <item.icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
