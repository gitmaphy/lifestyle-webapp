import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import {
  Bell,
  BadgeAlert,
  CalendarCheck,
  CalendarClock,
  CalendarX2,
  MoveRight,
  UserCheck,
  Receipt,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { menuContentClass, menuItemClass } from '@/app/shell/menu-styles'
import { useAuth } from '@/features/auth/auth-context'
import { cn } from '@/lib/utils'
import type { AppNotification, NotificationKind } from '../api'
import { notificationText, timeAgo } from '../format'
import { useLiveNotifications, useMarkRead, useNotifications } from '../hooks'

function KindIcon({ kind }: { kind: NotificationKind }) {
  const cls = 'mt-0.5 size-4 shrink-0 text-muted-foreground'
  switch (kind) {
    case 'booking_confirmed':
      return <CalendarCheck aria-hidden="true" className={cls} />
    case 'booking_cancelled':
      return <CalendarX2 aria-hidden="true" className={cls} />
    case 'booking_moved':
      return <MoveRight aria-hidden="true" className={cls} />
    case 'booking_reminder':
      return <CalendarClock aria-hidden="true" className={cls} />
    case 'membership_expiring':
      return <BadgeAlert aria-hidden="true" className={cls} />
    case 'waitlist_promoted':
      return <UserCheck aria-hidden="true" className={cls} />
    case 'session_cancelled':
      return <CalendarX2 aria-hidden="true" className={cls} />
    case 'subscription_due':
      return <Receipt aria-hidden="true" className={cls} />
  }
}

/**
 * Bell in the top bar: unread count, the latest notifications, mark read. New notifications
 * arrive live and are announced politely; previews hold no personal data.
 */
export function NotificationsBell({
  orgId,
  timeZone,
  bookingsHref,
  membershipHref,
  sessionsHref,
}: {
  orgId: string
  timeZone: string
  /** Where a notification leads (the member's My bookings or the staff calendar). */
  bookingsHref: string
  /** Where membership reminders lead (the member's Membership page); bookings page if absent. */
  membershipHref?: string
  /** Member app: where session notifications lead (Open plays). */
  sessionsHref?: string
}) {
  const auth = useAuth()
  const userId = auth.status === 'signed-in' ? auth.session.user.id : null
  useLiveNotifications(userId)
  const list = useNotifications(orgId)
  const markRead = useMarkRead(orgId)
  const navigate = useNavigate()
  const items = list.data ?? []
  const unread = items.filter((n) => !n.read)
  const [announcement, setAnnouncement] = useState('')
  const seen = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!list.data) return
    const ids = new Set(list.data.map((n) => n.id))
    if (seen.current) {
      const fresh = list.data.filter((n) => !n.read && !seen.current?.has(n.id))
      const first = fresh.at(0)
      if (first) {
        const { title } = notificationText(first, timeZone)
        setAnnouncement(
          fresh.length === 1
            ? `New notification: ${title}`
            : `${String(fresh.length)} new notifications`,
        )
      }
    }
    seen.current = ids
  }, [list.data, timeZone])

  function open(n: AppNotification) {
    if (!n.read) markRead.mutate([n.id])
    // Subscription reminders have no page of their own; the console banner says the same.
    if (n.kind === 'subscription_due') return
    const isSession = n.kind === 'waitlist_promoted' || n.kind === 'session_cancelled'
    void navigate(
      n.kind === 'membership_expiring' && membershipHref
        ? membershipHref
        : isSession && sessionsHref
          ? sessionsHref
          : bookingsHref,
    )
  }

  const label =
    unread.length === 0 ? 'Notifications' : `Notifications, ${String(unread.length)} unread`
  const now = new Date()

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          aria-label={label}
          className="relative flex size-11 items-center justify-center rounded-control hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <Bell aria-hidden="true" className="size-5" />
          {unread.length > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-4 font-semibold text-surface tabular-nums"
            >
              {unread.length > 9 ? '9+' : unread.length}
            </span>
          ) : null}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className={cn(menuContentClass, 'w-[min(22rem,calc(100vw-1rem))] p-0')}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
              <DropdownMenu.Label className="font-semibold">Notifications</DropdownMenu.Label>
              {unread.length > 0 ? (
                <DropdownMenu.Item
                  className={cn(menuItemClass, 'min-h-11 text-primary')}
                  disabled={markRead.isPending}
                  onSelect={(event) => {
                    event.preventDefault()
                    markRead.mutate(undefined)
                  }}
                >
                  Mark all as read
                </DropdownMenu.Item>
              ) : null}
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-1">
              {list.isPending ? (
                <p className="px-3 py-6 text-center text-muted-foreground">Loading…</p>
              ) : list.isError ? (
                <p className="px-3 py-6 text-center text-muted-foreground">
                  We couldn’t load your notifications. Try again in a moment.
                </p>
              ) : items.length === 0 ? (
                <p className="px-3 py-6 text-center text-muted-foreground">
                  No notifications yet. We’ll let you know about your bookings here.
                </p>
              ) : (
                items.map((n) => {
                  const { title, body } = notificationText(n, timeZone)
                  return (
                    <DropdownMenu.Item
                      key={n.id}
                      className={cn(menuItemClass, 'min-h-14 items-start py-2')}
                      aria-label={`${title}${n.read ? '' : ', unread'}. ${body}. ${timeAgo(n.createdAt, now, timeZone)}`}
                      onSelect={() => {
                        open(n)
                      }}
                    >
                      <KindIcon kind={n.kind} />
                      <span className="min-w-0 flex-1">
                        <span className={cn('block', !n.read && 'font-semibold')}>{title}</span>
                        <span className="block text-muted-foreground">{body}</span>
                        <span className="block text-xs text-muted-foreground">
                          {timeAgo(n.createdAt, now, timeZone)}
                        </span>
                      </span>
                      {n.read ? null : (
                        <span
                          aria-hidden="true"
                          className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                        />
                      )}
                    </DropdownMenu.Item>
                  )
                })
              )}
            </div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </>
  )
}
