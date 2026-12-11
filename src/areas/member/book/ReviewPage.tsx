import { AlertCircle, CalendarX2, Store, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { describeBookingError } from '@/features/booking/errors'
import { formatDayHeading, slotKey } from '@/features/booking/grid'
import { useCreateBooking } from '@/features/booking/hooks'
import { useSelection, type SelectedSlot } from '@/features/booking/selection'
import { formatHours } from '@/features/memberships/format'
import { useMyEntitlements } from '@/features/memberships/hooks'
import { formatMoney } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'

/** Review the selection and confirm it in one go (CLAUDE.md §5.2: all or nothing). */
export function ReviewPage() {
  const org = useCurrentOrg()
  const navigate = useNavigate()
  const selection = useSelection(org.orgId)
  const create = useCreateBooking(org.orgId)
  const [problem, setProblem] = useState<string | null>(null)
  const submitting = useRef(false)
  const bookPath = `/c/${org.slug}/book`
  const items = selection.list

  const byDate = new Map<string, SelectedSlot[]>()
  for (const item of items) byDate.set(item.date, [...(byDate.get(item.date) ?? []), item])
  const total = items.reduce((sum, s) => sum + (s.price ?? 0), 0)
  // Free court hours are taken off by the database when the booking is confirmed.
  const mine = useMyEntitlements(org.orgId)
  const freeLeft =
    mine.data?.status === 'active'
      ? mine.data.sports.reduce((sum, s) => sum + Math.max(s.freeMinutes - s.usedMinutes, 0), 0)
      : 0

  function confirm() {
    // No optimistic booking, and one request at a time (CLAUDE.md §6.4).
    if (submitting.current || items.length === 0) return
    submitting.current = true
    setProblem(null)
    const sent = [...items]
    create.mutate(sent, {
      onSuccess: () => {
        selection.clear()
        toast.success('Booking confirmed. Pay at the club when you arrive.')
        void navigate(`/c/${org.slug}/bookings`)
      },
      onError: (error) => {
        const result = describeBookingError(error, sent, org.timezone)
        const dropped = result.dropIndex === null ? undefined : sent.at(result.dropIndex)
        if (dropped) selection.remove([slotKey(dropped)])
        setProblem(result.message)
      },
      onSettled: () => {
        submitting.current = false
      },
    })
  }

  const alert = problem ? (
    <div
      role="alert"
      className="flex gap-3 rounded-panel border border-danger/40 bg-danger-soft px-4 py-3 text-sm text-foreground"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-danger" />
      <p>{problem}</p>
    </div>
  ) : null

  if (items.length === 0) {
    return (
      <AppPage title="Review your booking">
        {alert}
        <EmptyState
          icon={<CalendarX2 />}
          title="Nothing selected"
          description="Pick one or more times on the courts to book them."
          action={
            <Button asChild>
              <Link to={bookPath}>Choose times</Link>
            </Button>
          }
        />
      </AppPage>
    )
  }

  return (
    <AppPage title="Review your booking" subtitle="Check your slots, then confirm.">
      {alert}

      <section
        aria-labelledby="review-slots"
        className="rounded-panel border border-border bg-surface"
      >
        <h2 id="review-slots" className="sr-only">
          Your slots
        </h2>
        {[...byDate.entries()].map(([date, slots]) => (
          <div key={date} className="border-b border-border last:border-b-0">
            <h3 className="bg-surface-muted px-4 py-2 text-sm font-semibold">
              {formatDayHeading(date)}
            </h3>
            <ul>
              {slots.map((slot) => {
                const time = formatSlotLabel(slot.start, slot.end, org.timezone)
                return (
                  <li
                    key={slotKey(slot)}
                    className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium tabular-nums">{time}</p>
                      <p className="text-sm text-muted-foreground">
                        {slot.resourceName} · {slot.typeLabel}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">
                      {slot.price === null ? '—' : formatMoney(slot.price, org.currency)}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={create.isPending}
                      aria-label={`Remove ${slot.resourceName}, ${time} on ${formatDayHeading(date)}`}
                      onClick={() => {
                        selection.remove([slotKey(slot)])
                      }}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-border px-4 py-3">
          <p className="font-semibold">{freeLeft > 0 ? 'Total before free hours' : 'Total'}</p>
          <p className="text-lg font-semibold tabular-nums">{formatMoney(total, org.currency)}</p>
        </div>
      </section>

      {freeLeft > 0 ? (
        <p className="rounded-panel border border-border bg-surface px-4 py-3 text-sm">
          You have {formatHours(freeLeft)} of free court time left this month. It’s taken off when
          you confirm, and My bookings shows what you pay.
        </p>
      ) : null}

      <div className="flex gap-3 rounded-panel border border-border bg-surface px-4 py-3">
        <Store aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
        <div>
          <p className="font-medium">Pay at the club</p>
          <p className="text-sm text-muted-foreground">
            Your booking is confirmed straight away. Pay at the front desk when you arrive. Prices
            are checked again when you confirm, and My bookings shows what you pay.
          </p>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" asChild>
          <Link to={bookPath}>Back to courts</Link>
        </Button>
        <Button onClick={confirm} disabled={create.isPending || items.length === 0}>
          {create.isPending
            ? 'Booking…'
            : `Confirm ${String(items.length)} ${items.length === 1 ? 'slot' : 'slots'}`}
        </Button>
      </div>
    </AppPage>
  )
}
