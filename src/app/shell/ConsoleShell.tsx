import * as Dialog from '@radix-ui/react-dialog'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import * as Tooltip from '@radix-ui/react-tooltip'
import { ChevronDown, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CommandPalette, SearchButton } from './CommandPalette'
import { menuContentClass, menuItemClass } from './menu-styles'
import type { NavItem } from './nav'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'

const RAIL_KEY = 'lc-rail-expanded'

export type OrgSwitcherOption = { slug: string; name: string; href: string }

function readRailExpanded(): boolean {
  try {
    return window.localStorage.getItem(RAIL_KEY) === 'true'
  } catch {
    return false
  }
}

function Logo() {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 items-center justify-center rounded-control bg-primary text-sm font-bold text-primary-foreground"
    >
      LC
    </span>
  )
}

function RailLink({ item, expanded }: { item: NavItem; expanded: boolean }) {
  const link = (
    <NavLink
      to={item.to}
      {...(item.end ? { end: true } : {})}
      aria-label={expanded ? undefined : item.label}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-control px-3 text-sm',
          expanded ? 'w-full' : 'w-11 justify-center px-0',
          isActive
            ? 'bg-primary-soft font-medium text-primary'
            : 'text-muted-foreground hover:bg-surface-muted hover:text-foreground',
        )
      }
    >
      <item.icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.5} />
      {expanded ? <span>{item.label}</span> : null}
    </NavLink>
  )
  if (expanded) return link
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{link}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={8}
          className="z-50 rounded-control bg-foreground px-2 py-1 text-xs text-background"
        >
          {item.label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

function OrgSwitcher({ current, options }: { current: string; options: OrgSwitcherOption[] }) {
  if (options.length < 2) {
    return <span className="truncate text-sm font-medium">{current}</span>
  }
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="flex min-h-11 items-center gap-1 rounded-control px-2 text-sm font-medium hover:bg-surface-muted">
        <span className="sr-only">Switch club. Current club: </span>
        <span className="max-w-40 truncate">{current}</span>
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={6} className={menuContentClass}>
          {options.map((option) => (
            <DropdownMenu.Item key={option.slug} asChild className={menuItemClass}>
              <Link to={option.href}>{option.name}</Link>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/**
 * Supabase Studio-style console shell (CLAUDE.md §6.1, §6.7): slim icon rail with tooltips
 * (expandable to labels), top bar with club switcher, search (⌘K), notifications, theme and
 * account menu. On phones the rail becomes a menu drawer.
 */
export function ConsoleShell({
  areaLabel,
  nav,
  orgName,
  orgOptions = [],
  banner,
  notifications,
  children,
}: {
  areaLabel: string
  nav: NavItem[]
  orgName?: string
  orgOptions?: OrgSwitcherOption[]
  /** Strip above the page content, e.g. the read-only support view notice. */
  banner?: ReactNode
  /** Notifications bell (club console only). */
  notifications?: ReactNode
  children?: ReactNode
}) {
  const [expanded, setExpanded] = useState(readRailExpanded)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const toggleRail = () => {
    setExpanded((value) => {
      try {
        window.localStorage.setItem(RAIL_KEY, String(!value))
      } catch {
        // ignore unavailable storage
      }
      return !value
    })
  }

  return (
    <Tooltip.Provider delayDuration={200}>
      <div className="flex min-h-dvh">
        <nav
          aria-label={areaLabel}
          className={cn(
            'sticky top-0 hidden h-dvh shrink-0 flex-col gap-1 border-r border-border bg-surface p-2.5 md:flex',
            expanded ? 'w-56' : 'w-16 items-center',
          )}
        >
          <div className={cn('mb-3 flex items-center gap-2', expanded && 'px-1')}>
            <Logo />
            {expanded ? <span className="text-sm font-semibold">Lifestyle Club</span> : null}
          </div>
          {/* Scrolls when the menu is taller than the window, so every item stays reachable. The
              padding keeps focus rings inside the scroll area. */}
          <ul
            className={cn(
              '-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1 py-0.5',
              expanded && 'w-full',
            )}
          >
            {nav.map((item) => (
              <li key={item.to}>
                <RailLink item={item} expanded={expanded} />
              </li>
            ))}
          </ul>
          <Button
            variant="ghost"
            size="icon"
            aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
            aria-expanded={expanded}
            onClick={toggleRail}
          >
            {expanded ? (
              <PanelLeftClose aria-hidden="true" />
            ) : (
              <PanelLeftOpen aria-hidden="true" />
            )}
          </Button>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex min-h-16 items-center gap-2 border-b border-border bg-surface px-3 sm:px-6">
            <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
              <Dialog.Trigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation"
                  className="md:hidden"
                >
                  <Menu aria-hidden="true" />
                </Button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/30" />
                <Dialog.Content
                  aria-describedby={undefined}
                  className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col gap-1 border-r border-border bg-surface p-3"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <Dialog.Title className="flex items-center gap-2 text-sm font-semibold">
                      <Logo /> {areaLabel}
                    </Dialog.Title>
                    <Dialog.Close asChild>
                      <Button variant="ghost" size="icon" aria-label="Close navigation">
                        <X aria-hidden="true" />
                      </Button>
                    </Dialog.Close>
                  </div>
                  <nav aria-label={areaLabel}>
                    <ul className="flex flex-col gap-1">
                      {nav.map((item) => (
                        <li key={item.to}>
                          <NavLink
                            to={item.to}
                            {...(item.end ? { end: true } : {})}
                            onClick={() => {
                              setDrawerOpen(false)
                            }}
                            className={({ isActive }) =>
                              cn(
                                'flex min-h-11 items-center gap-3 rounded-control px-3 text-sm',
                                isActive
                                  ? 'bg-primary-soft font-medium text-primary'
                                  : 'text-muted-foreground hover:bg-surface-muted',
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
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>

            <div className="min-w-0 flex-1">
              {orgName ? (
                <OrgSwitcher current={orgName} options={orgOptions} />
              ) : (
                <span className="text-sm font-medium">{areaLabel}</span>
              )}
            </div>

            <SearchButton
              onOpen={() => {
                setPaletteOpen(true)
              }}
            />
            {notifications}
            <ThemeToggle />
            <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />
            <UserMenu />
          </header>

          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            {banner}
            {children ?? <Outlet />}
          </main>
        </div>

        <CommandPalette items={nav} open={paletteOpen} onOpenChange={setPaletteOpen} />
      </div>
    </Tooltip.Provider>
  )
}
