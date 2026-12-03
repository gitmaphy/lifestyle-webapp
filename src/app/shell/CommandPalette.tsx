import * as Dialog from '@radix-ui/react-dialog'
import { Command } from 'cmdk'
import { Search } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useReturnFocus } from '@/hooks/use-return-focus'
import type { NavItem } from './nav'

/**
 * ⌘K / Ctrl+K palette (CLAUDE.md §6.1). Radix Dialog traps focus and returns it to whatever
 * opened the palette; cmdk gives the combobox/listbox semantics.
 */
export function CommandPalette({
  items,
  open,
  onOpenChange,
}: {
  items: NavItem[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const returnFocus = useReturnFocus(open)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        typeof event.key === 'string' &&
        event.key.toLowerCase() === 'k' &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault()
        onOpenChange(!open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onOpenChange])

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-foreground/30" />
        <Dialog.Content
          aria-describedby={undefined}
          onCloseAutoFocus={returnFocus}
          className="fixed top-[15vh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 overflow-hidden rounded-panel border border-border bg-surface shadow-pop"
        >
          <Dialog.Title className="sr-only">Search and go to</Dialog.Title>
          <Command label="Search and go to" className="flex flex-col">
            <div className="flex items-center gap-2 border-b border-border px-3">
              <Search aria-hidden="true" className="size-4 text-muted-foreground" />
              <Command.Input
                placeholder="Search pages…"
                className="min-h-12 flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <Command.List className="max-h-80 overflow-y-auto p-1">
              <Command.Empty className="px-3 py-6 text-center text-sm text-muted-foreground">
                No matching pages.
              </Command.Empty>
              <Command.Group
                heading="Go to"
                className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground"
              >
                {items.map((item) => (
                  <Command.Item
                    key={item.to}
                    value={item.label}
                    onSelect={() => {
                      onOpenChange(false)
                      void navigate(item.to)
                    }}
                    className="flex min-h-10 cursor-pointer items-center gap-2 rounded-control px-2 text-sm data-[selected=true]:bg-surface-muted"
                  >
                    <item.icon aria-hidden="true" className="size-4 text-muted-foreground" />
                    {item.label}
                  </Command.Item>
                ))}
              </Command.Group>
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** Search field in the top bar that opens the palette. */
export function SearchButton({ onOpen }: { onOpen: () => void }) {
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
      className="flex min-h-11 items-center gap-2 rounded-control border border-border bg-surface-muted px-3 text-sm text-muted-foreground hover:text-foreground sm:w-64"
    >
      <Search aria-hidden="true" className="size-4" />
      <span className="hidden sm:inline">Search…</span>
      <span className="sr-only sm:hidden">Search</span>
      <kbd
        aria-hidden="true"
        className="ml-auto hidden rounded border border-border px-1.5 text-xs sm:inline"
      >
        {isMac ? '⌘K' : 'Ctrl K'}
      </kbd>
    </button>
  )
}
