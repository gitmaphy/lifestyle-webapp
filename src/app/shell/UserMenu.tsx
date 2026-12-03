import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ChevronDown, LogOut } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/auth-context'
import { authCopy } from '@/features/auth/copy'
import { useSignOut } from '@/features/auth/hooks'
import { initialsFrom } from './initials'
import { menuContentClass, menuItemClass } from './menu-styles'

/** Avatar + chevron menu with the signed-in email and sign out. */
export function UserMenu() {
  const auth = useAuth()
  const signOut = useSignOut()
  // Shells are only used signed in, except the sample-data UI kit preview.
  if (auth.status !== 'signed-in') return null
  const email = auth.session.user.email ?? ''
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label="Account menu"
        className="flex min-h-11 items-center gap-2 rounded-control px-2 hover:bg-surface-muted"
      >
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
        >
          {initialsFrom(email)}
        </span>
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={menuContentClass}>
          <DropdownMenu.Label className="max-w-64 truncate px-2 py-1.5 text-xs text-muted-foreground">
            Signed in as {email}
          </DropdownMenu.Label>
          <DropdownMenu.Separator className="my-1 h-px bg-border" />
          <DropdownMenu.Item
            className={menuItemClass}
            disabled={signOut.isPending}
            onSelect={() => {
              signOut.mutate(undefined, {
                onError: () => toast.error(authCopy.signOutError),
              })
            }}
          >
            <LogOut aria-hidden="true" className="size-4" />
            {authCopy.signOut}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
