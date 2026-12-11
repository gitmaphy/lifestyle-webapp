import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SidePanel } from '@/components/ui/side-panel'
import { formatSlotLabel } from '@/lib/slots'
import { formatInTimeZone } from 'date-fns-tz'
import { useCurrentOrg } from '@/features/auth/current-org'
import { PaymentSection } from '@/features/payments/components/PaymentSection'
import { usePaymentConfirm } from '@/features/payments/components/PaymentConfirmDialog'
import { slotKey } from '../grid'
import { useCancelBooking, useMoveBooking } from '../hooks'
import type { StaffSlot } from '../staff-api'
import { staffBookingErrorText } from '../staff-errors'

/** A booking on the staff calendar: who it's for, move it to another free time, or cancel it. */
export function BookingDetailPanel({
  timeZone,
  slot,
  freeSlots,
  onClose,
}: {
  timeZone: string
  slot: StaffSlot | null
  /** Free times on the same day, any court, to move to. */
  freeSlots: readonly StaffSlot[]
  onClose: () => void
}) {
  const [target, setTarget] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const move = useMoveBooking()
  const cancel = useCancelBooking()
  const org = useCurrentOrg()
  const pay = usePaymentConfirm(org.orgId)

  function close() {
    setTarget('')
    setConfirming(false)
    setProblem(null)
    cancel.reset()
    onClose()
  }

  if (!slot?.bookingId) return null
  const bookingId = slot.bookingId
  const time = formatSlotLabel(slot.start, slot.end, timeZone)
  const day = formatInTimeZone(slot.start, timeZone, 'EEE, MMM d')
  const who = slot.bookedFor ?? 'Member'
  const busy = move.isPending || cancel.isPending
  const to = freeSlots.find((s) => slotKey(s) === target)

  function doMove() {
    if (!to || busy) return
    setProblem(null)
    move.mutate(
      { bookingId, to: { resourceId: to.resourceId, start: to.start, end: to.end } },
      {
        onSuccess: () => {
          toast.success(
            `Moved to ${to.resourceName}, ${formatSlotLabel(to.start, to.end, timeZone)}`,
          )
          close()
        },
        onError: (error) => {
          setProblem(staffBookingErrorText(error))
        },
      },
    )
  }

  return (
    <>
      <SidePanel
        open={!confirming && !pay.open}
        onOpenChange={(open) => {
          if (!open && !busy) close()
        }}
        title={who}
        description={`${slot.resourceName} · ${day} · ${time}`}
        footer={
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              cancel.reset()
              setConfirming(true)
            }}
          >
            Cancel booking
          </Button>
        }
      >
        <div className="flex flex-col gap-5">
          <p className="text-sm">
            <span className="inline-flex rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium">
              {slot.walkIn ? 'Walk-in' : 'Member'}
            </span>
          </p>
          {problem ? (
            <p
              role="alert"
              className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {problem}
            </p>
          ) : null}
          <PaymentSection
            orgId={org.orgId}
            timeZone={timeZone}
            subject={{ kind: 'booking', id: bookingId }}
            what={`${who}, ${slot.resourceName}, ${day}, ${time}`}
            onRequest={pay.ask}
          />
          <section aria-labelledby="move-heading" className="flex flex-col gap-3">
            <h3 id="move-heading" className="font-semibold">
              Move to another time
            </h3>
            <p id="move-help" className="text-sm text-muted-foreground">
              Free times on {day}. The price is worked out again for the new time.
            </p>
            {freeSlots.length === 0 ? (
              <p className="text-sm text-muted-foreground">No free times left on this day.</p>
            ) : (
              <>
                <label htmlFor="move-target" className="text-sm font-medium">
                  New court and time
                </label>
                <select
                  id="move-target"
                  aria-describedby="move-help"
                  value={target}
                  onChange={(e) => {
                    setTarget(e.target.value)
                  }}
                  className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="">Choose a time</option>
                  {freeSlots.map((s) => (
                    <option key={slotKey(s)} value={slotKey(s)}>
                      {s.resourceName} · {formatSlotLabel(s.start, s.end, timeZone)}
                    </option>
                  ))}
                </select>
                <div>
                  <Button variant="outline" onClick={doMove} disabled={!to || busy}>
                    {move.isPending ? 'Moving…' : 'Move booking'}
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>
      </SidePanel>
      {pay.dialog}
      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) setConfirming(false)
        }}
        title="Cancel this booking?"
        description={
          <p>
            {who}, {slot.resourceName}, {day}, {time}. The time is freed for others. This can’t be
            undone.
          </p>
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        pendingLabel="Cancelling…"
        tone="danger"
        pending={cancel.isPending}
        error={cancel.isError ? staffBookingErrorText(cancel.error) : null}
        onConfirm={() => {
          if (cancel.isPending) return
          cancel.mutate(bookingId, {
            onSuccess: () => {
              toast.success('Booking cancelled')
              close()
            },
          })
        }}
      />
    </>
  )
}
