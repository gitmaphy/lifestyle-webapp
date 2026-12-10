import {
  BadgeCheck,
  CalendarCheck,
  CalendarPlus,
  CalendarX2,
  CircleSlash,
  Clock,
  Store,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import type { BookingStatus, MyBooking } from '@/features/booking/api'
import { useCancelBooking, useMyBookings } from '@/features/booking/hooks'
import { downloadIcs } from '@/features/booking/ics'
import { usePaymentStates } from '@/features/payments/hooks'
import { formatMoney } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'
import { cn } from '@/lib/utils'
import { formatInTimeZone } from 'date-fns-tz'

function statusStyle(status: BookingStatus, past: boolean) {
  switch (status) {
    case 'confirmed':
      return past
        ? {
            label: 'Past',
            Icon: CalendarCheck,
            className: 'bg-surface-muted text-muted-foreground',
          }
        : { label: 'Confirmed', Icon: CalendarCheck, className: 'bg-success-soft text-success' }
    case 'pending':
      return { label: 'Waiting', Icon: Clock, className: 'bg-warning-soft text-warning' }
    case 'cancelled':
      return {
        label: 'Cancelled',
        Icon: CircleSlash,
        className: 'bg-surface-muted text-muted-foreground',
      }
    case 'expired':
      return {
        label: 'Expired',
        Icon: CircleSlash,
        className: 'bg-surface-muted text-muted-foreground',
      }
  }
}

function errorText(error: unknown): string {
  // Cancel errors with a hint (cut-off passed, already cancelled) are written for members.
  if (typeof error === 'object' && error !== null) {
    const hint: unknown = Reflect.get(error, 'hint')
    const message: unknown = Reflect.get(error, 'message')
    if (typeof hint === 'string' && hint !== '' && typeof message === 'string') return message
  }
  return 'We couldn’t cancel this booking. Please try again.'
}

/** The member's bookings: upcoming first, then past and cancelled (CLAUDE.md §2.3). */
export function MyBookingsPage() {
  const org = useCurrentOrg()
  const bookings = useMyBookings(org.orgId)
  const cancel = useCancelBooking()
  const [toCancel, setToCancel] = useState<MyBooking | null>(null)
  const now = Date.now()

  const day = (d: Date) => formatInTimeZone(d, org.timezone, 'EEE, MMM d')
  const describe = (b: MyBooking) =>
    `${b.courtName}, ${day(b.start)}, ${formatSlotLabel(b.start, b.end, org.timezone)}`

  const list = bookings.data ?? []
  const upcoming = list.filter(
    (b) => b.end.getTime() > now && (b.status === 'confirmed' || b.status === 'pending'),
  )
  const past = list.filter((b) => !upcoming.includes(b)).reverse()
  // Paid, to pay at the club, or a refund due, per reservation. Only the member's own.
  const payments = usePaymentStates(org.orgId, { bookingIds: list.map((b) => b.id) })

  function paymentNote(b: MyBooking, active: boolean) {
    const state = payments.data?.get(b.id)?.state
    if (state === 'paid' && active) {
      return (
        <span className="inline-flex items-center gap-1 font-medium text-success">
          <BadgeCheck aria-hidden="true" className="size-3.5" />
          Paid
        </span>
      )
    }
    if (state === 'refund_due') {
      return (
        <span className="inline-flex items-center gap-1 font-medium text-warning">
          <Store aria-hidden="true" className="size-3.5" />
          Refund due from the club
        </span>
      )
    }
    if (!active) return null
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Store aria-hidden="true" className="size-3.5" />
        Pay at the club
      </span>
    )
  }

  function renderItem(b: MyBooking, isPast: boolean) {
    const { label, Icon, className } = statusStyle(b.status, isPast)
    const active = !isPast
    return (
      <li
        key={b.id}
        className="flex flex-col gap-3 border-t border-border px-4 py-4 first:border-t-0 sm:flex-row sm:items-center"
      >
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{day(b.start)}</p>
          <p className="tabular-nums">{formatSlotLabel(b.start, b.end, org.timezone)}</p>
          <p className="text-sm text-muted-foreground">
            {b.courtName} · {b.facilityName}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
                className,
              )}
            >
              <Icon aria-hidden="true" className="size-3.5" />
              {label}
            </span>
            <span className="tabular-nums">{formatMoney(b.price, b.currency)}</span>
            {paymentNote(b, active)}
          </p>
        </div>
        {active ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              aria-label={`Add to calendar: ${describe(b)}`}
              onClick={() => {
                downloadIcs({
                  uid: b.id,
                  title: `${b.courtName}, ${b.facilityName}`,
                  location: org.name,
                  start: b.start,
                  end: b.end,
                })
              }}
            >
              <CalendarPlus aria-hidden="true" />
              Add to calendar
            </Button>
            {b.canCancel ? (
              <Button
                variant="ghost"
                aria-label={`Cancel ${describe(b)}`}
                onClick={() => {
                  cancel.reset()
                  setToCancel(b)
                }}
              >
                Cancel
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                Too late to cancel online. Contact the club.
              </p>
            )}
          </div>
        ) : null}
      </li>
    )
  }

  return (
    <AppPage title="My bookings" subtitle="Your court bookings at this club.">
      {bookings.isError ? (
        <ErrorState
          message="We couldn’t load your bookings."
          onRetry={() => {
            void bookings.refetch()
          }}
        />
      ) : bookings.isPending ? (
        <Skeleton className="h-64 w-full rounded-panel" />
      ) : (
        <>
          <section aria-labelledby="upcoming-heading" className="flex flex-col gap-3">
            <h2 id="upcoming-heading" className="text-lg font-semibold">
              Upcoming
            </h2>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarX2 />}
                title="No upcoming bookings"
                description="When you book a court, it will show here."
                action={
                  org.enabledFeatures.length > 0 ? (
                    <Button asChild>
                      <Link to={`/c/${org.slug}/book`}>Book a court</Link>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="rounded-panel border border-border bg-surface">
                {upcoming.map((b) => renderItem(b, false))}
              </ul>
            )}
          </section>
          {past.length > 0 ? (
            <section aria-labelledby="past-heading" className="flex flex-col gap-3">
              <h2 id="past-heading" className="text-lg font-semibold">
                Past and cancelled
              </h2>
              <ul className="rounded-panel border border-border bg-surface">
                {past.map((b) => renderItem(b, true))}
              </ul>
            </section>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={toCancel !== null}
        onOpenChange={(open) => {
          if (!open) setToCancel(null)
        }}
        title="Cancel this booking?"
        description={
          toCancel ? (
            <>
              <p>{describe(toCancel)}.</p>
              <p>The court is freed for other members. This can’t be undone.</p>
            </>
          ) : null
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        pendingLabel="Cancelling…"
        tone="danger"
        pending={cancel.isPending}
        error={cancel.isError ? errorText(cancel.error) : null}
        onConfirm={() => {
          if (!toCancel || cancel.isPending) return
          cancel.mutate(toCancel.id, {
            onSuccess: () => {
              setToCancel(null)
              toast.success('Booking cancelled')
            },
          })
        }}
      />
    </AppPage>
  )
}
