import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { useAddBlock } from '@/features/facilities/hooks'
import { formatSlotLabel } from '@/lib/slots'
import { formatInTimeZone } from 'date-fns-tz'
import { useFindMembers, useStaffCreateBooking } from '../hooks'
import type { StaffSlot } from '../staff-api'
import { staffBookingErrorText } from '../staff-errors'

/**
 * Front desk books a free time for a member or a walk-in, or (owner/admin) blocks it. The
 * database applies every rule and the price; walk-ins pay the non-member price.
 */
export function NewBookingPanel({
  orgId,
  timeZone,
  slot,
  canBlock,
  onClose,
}: {
  orgId: string
  timeZone: string
  slot: StaffSlot | null
  canBlock: boolean
  onClose: () => void
}) {
  const [who, setWho] = useState<'member' | 'walk-in'>('member')
  const [query, setQuery] = useState('')
  const [memberId, setMemberId] = useState('')
  const [guest, setGuest] = useState('')
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const members = useFindMembers(orgId, who === 'member' ? query : '')
  const create = useStaffCreateBooking(orgId)
  const block = useAddBlock(orgId)

  function close() {
    setWho('member')
    setQuery('')
    setMemberId('')
    setGuest('')
    setReason('')
    setProblem(null)
    onClose()
  }

  if (!slot) return null

  const time = formatSlotLabel(slot.start, slot.end, timeZone)
  const day = formatInTimeZone(slot.start, timeZone, 'EEE, MMM d')
  const guestName = guest.trim()
  const ready = who === 'member' ? memberId !== '' : guestName.length > 0 && guestName.length <= 80
  const busy = create.isPending || block.isPending
  const item = { resourceId: slot.resourceId, start: slot.start, end: slot.end }

  function book() {
    if (!ready || busy) return
    setProblem(null)
    create.mutate(
      {
        items: [item],
        bookFor:
          who === 'member'
            ? { kind: 'member', userId: memberId }
            : { kind: 'walk-in', name: guestName },
      },
      {
        onSuccess: () => {
          toast.success(`Booked ${slot?.resourceName ?? ''}, ${time}`)
          close()
        },
        onError: (error) => {
          setProblem(staffBookingErrorText(error))
        },
      },
    )
  }

  function addBlock() {
    if (reason.trim() === '' || busy || !slot) return
    setProblem(null)
    block.mutate(
      { resourceId: slot.resourceId, start: slot.start, end: slot.end, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success('Time blocked')
          close()
        },
        onError: () => {
          setProblem('We couldn’t block this time. It may already be booked or blocked.')
        },
      },
    )
  }

  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open && !busy) close()
      }}
      title={`Book ${slot.resourceName}`}
      description={`${day} · ${time}`}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={book} disabled={!ready || busy}>
            {create.isPending ? 'Booking…' : 'Book'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {problem ? (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {problem}
          </p>
        ) : null}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">Book for</legend>
          {(
            [
              ['member', 'A member'],
              ['walk-in', 'A walk-in (no account)'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="radio"
                name="book-for"
                value={value}
                checked={who === value}
                onChange={() => {
                  setWho(value)
                  setProblem(null)
                }}
                className="size-4 accent-primary"
              />
              {label}
            </label>
          ))}
        </fieldset>

        {who === 'member' ? (
          <div className="flex flex-col gap-3">
            <FormField
              label="Find a member"
              hint="Type at least 2 letters of their name or email."
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setMemberId('')
              }}
            />
            {query.trim().length < 2 ? null : members.isPending ? (
              <p className="text-sm text-muted-foreground">Searching…</p>
            ) : members.isError ? (
              <p role="alert" className="text-sm text-danger">
                We couldn’t search members. Please try again.
              </p>
            ) : members.data.length === 0 ? (
              <p className="text-sm text-muted-foreground" role="status">
                No members match “{query.trim()}”.
              </p>
            ) : (
              <fieldset className="flex flex-col rounded-panel border border-border">
                <legend className="sr-only">Choose a member</legend>
                {members.data.map((m) => (
                  <label
                    key={m.userId}
                    className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-border px-3 py-2 text-sm last:border-b-0"
                  >
                    <input
                      type="radio"
                      name="member"
                      value={m.userId}
                      checked={memberId === m.userId}
                      onChange={() => {
                        setMemberId(m.userId)
                      }}
                      className="size-4 accent-primary"
                    />
                    <span className="font-medium">{m.name}</span>
                    <span className="text-muted-foreground">{m.email}</span>
                  </label>
                ))}
              </fieldset>
            )}
          </div>
        ) : (
          <FormField
            label="Walk-in’s name"
            hint="Only the name is kept. Walk-ins pay the non-member price."
            maxLength={80}
            autoComplete="off"
            value={guest}
            onChange={(e) => {
              setGuest(e.target.value)
            }}
          />
        )}

        {canBlock ? (
          <section
            aria-labelledby="block-heading"
            className="flex flex-col gap-3 border-t border-border pt-5"
          >
            <h3 id="block-heading" className="font-semibold">
              Or block this time
            </h3>
            <FormField
              label="Reason"
              hint="For staff only, e.g. Resurfacing. Members see “Closed”."
              maxLength={120}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value)
              }}
            />
            <div>
              <Button variant="outline" onClick={addBlock} disabled={reason.trim() === '' || busy}>
                {block.isPending ? 'Blocking…' : 'Block time'}
              </Button>
            </div>
          </section>
        ) : null}
      </div>
    </SidePanel>
  )
}
