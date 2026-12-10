import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SidePanel } from '@/components/ui/side-panel'
import { formatMoney } from '@/lib/money'
import { useCurrentOrg } from '@/features/auth/current-org'
import { PaymentSection } from '@/features/payments/components/PaymentSection'
import { usePaymentConfirm } from '@/features/payments/components/PaymentConfirmDialog'
import {
  describeMembershipError,
  type ClubMember,
  type Membership,
  type MembershipAction,
} from '../api'
import { formatDay, kindLabel, planLength } from '../format'
import { useAssignMembership, useChangeMembership, useMemberships, usePlans } from '../hooks'

function statusText(m: Membership, today: string): string {
  if (m.status === 'cancelled') return 'Cancelled'
  if (m.status === 'frozen') return `Frozen since ${formatDay(m.frozenOn ?? today)}`
  if (m.startsOn > today) return 'Starts later'
  if (m.endsOn < today) return 'Expired'
  if (m.visitsLeft === 0) return 'No visits left'
  return 'Active'
}

/**
 * One person's memberships (newest first). Owner/admin sell a plan, renew, freeze, unfreeze or
 * cancel; front desk sees the same panel read-only.
 */
export function MemberPanel({
  orgId,
  currency,
  today,
  member,
  canEdit,
  onClose,
}: {
  orgId: string
  currency: string
  /** The club's today, yyyy-MM-dd. */
  today: string
  member: ClubMember | null
  canEdit: boolean
  onClose: () => void
}) {
  const memberships = useMemberships(orgId, member?.userId ?? null)
  const plans = usePlans(orgId)
  const assign = useAssignMembership(orgId)
  const change = useChangeMembership(orgId)
  const [planId, setPlanId] = useState('')
  const [startsOn, setStartsOn] = useState(today)
  const [problem, setProblem] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<Membership | null>(null)
  const org = useCurrentOrg()
  const pay = usePaymentConfirm(orgId)

  if (!member) return null
  const onSale = (plans.data ?? []).filter((p) => p.active)
  const busy = assign.isPending || change.isPending

  function sell() {
    if (!member || planId === '' || busy) return
    setProblem(null)
    assign.mutate(
      { userId: member.userId, planId, startsOn },
      {
        onSuccess: () => {
          toast.success('Membership added')
          setPlanId('')
        },
        onError: (error) => {
          setProblem(describeMembershipError(error))
        },
      },
    )
  }

  function act(m: Membership, action: MembershipAction, done: string) {
    if (busy) return
    setProblem(null)
    change.mutate(
      { id: m.id, action },
      {
        onSuccess: () => {
          toast.success(done)
          setCancelling(null)
        },
        onError: (error) => {
          setProblem(describeMembershipError(error))
          setCancelling(null)
        },
      },
    )
  }

  return (
    <>
      <SidePanel
        open={cancelling === null && !pay.open}
        onOpenChange={(open) => {
          if (!open && !busy) onClose()
        }}
        title={member.name}
        description={member.email}
      >
        <div className="flex flex-col gap-6">
          {problem ? (
            <p
              role="alert"
              className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {problem}
            </p>
          ) : null}

          <section aria-labelledby="memberships-heading" className="flex flex-col gap-3">
            <h3 id="memberships-heading" className="font-semibold">
              Memberships
            </h3>
            {memberships.isPending ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : memberships.isError ? (
              <p role="alert" className="text-sm text-danger">
                We couldn’t load the memberships. Please try again.
              </p>
            ) : memberships.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">No memberships yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border rounded-panel border border-border">
                {memberships.data.map((m) => {
                  const live = m.status !== 'cancelled' && m.endsOn >= today
                  const running = m.status === 'active' && m.startsOn <= today && live
                  const canFreeze = running && (m.planKind === 'monthly' || m.planKind === 'annual')
                  return (
                    <li key={m.id} className="flex flex-col gap-2 p-3 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-medium">
                          {m.planName}{' '}
                          <span className="font-normal text-muted-foreground">
                            ({kindLabel(m.planKind)})
                          </span>
                        </span>
                        <span className="text-xs font-medium">{statusText(m, today)}</span>
                      </div>
                      <p className="text-muted-foreground">
                        {formatDay(m.startsOn)} to {formatDay(m.endsOn)} ·{' '}
                        {formatMoney(m.price, m.currency)}
                        {m.visitsLeft !== null ? ` · ${String(m.visitsLeft)} visits left` : ''}
                      </p>
                      <PaymentSection
                        orgId={orgId}
                        timeZone={org.timezone}
                        subject={{ kind: 'membership', id: m.id }}
                        what={`${member.name}, ${m.planName}`}
                        onRequest={pay.ask}
                      />
                      {canEdit && (live || m.status === 'frozen') ? (
                        <div className="flex flex-wrap gap-2">
                          {m.status !== 'frozen' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => {
                                act(m, 'renew', 'Membership renewed')
                              }}
                            >
                              Renew
                            </Button>
                          ) : null}
                          {canFreeze ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => {
                                act(m, 'freeze', 'Membership frozen')
                              }}
                            >
                              Freeze
                            </Button>
                          ) : null}
                          {m.status === 'frozen' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => {
                                act(m, 'unfreeze', 'Membership unfrozen; end date moved')
                              }}
                            >
                              Unfreeze
                            </Button>
                          ) : null}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-danger"
                            disabled={busy}
                            onClick={() => {
                              change.reset()
                              setCancelling(m)
                            }}
                          >
                            Cancel membership
                          </Button>
                        </div>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {canEdit ? (
            <section
              aria-labelledby="sell-heading"
              className="flex flex-col gap-3 border-t border-border pt-5"
            >
              <h3 id="sell-heading" className="font-semibold">
                Add a membership
              </h3>
              {onSale.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No plans on sale yet. Add one under Membership plans.
                </p>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="sell-plan" className="text-sm font-medium">
                      Plan
                    </label>
                    <select
                      id="sell-plan"
                      value={planId}
                      onChange={(e) => {
                        setPlanId(e.target.value)
                      }}
                      className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
                    >
                      <option value="">Choose a plan</option>
                      {onSale.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {planLength(p)} · {formatMoney(p.price, currency)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="sell-start" className="text-sm font-medium">
                      Start date
                    </label>
                    <input
                      id="sell-start"
                      type="date"
                      value={startsOn}
                      onChange={(e) => {
                        setStartsOn(e.target.value)
                      }}
                      className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Payment is taken at the club for now. Members with an active membership pay the
                    member price for courts.
                  </p>
                  <div>
                    <Button onClick={sell} disabled={planId === '' || startsOn === '' || busy}>
                      {assign.isPending ? 'Adding…' : 'Add membership'}
                    </Button>
                  </div>
                </>
              )}
            </section>
          ) : (
            <p className="text-sm text-muted-foreground">
              Only the club’s owner or admins can change memberships.
            </p>
          )}
        </div>
      </SidePanel>
      {pay.dialog}
      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => {
          if (!open) setCancelling(null)
        }}
        title="Cancel this membership?"
        description={
          cancelling ? (
            <p>
              {member.name}, {cancelling.planName}, {formatDay(cancelling.startsOn)} to{' '}
              {formatDay(cancelling.endsOn)}. It ends today and can’t be undone. No refund is made
              here.
            </p>
          ) : null
        }
        confirmLabel="Cancel membership"
        cancelLabel="Keep membership"
        pendingLabel="Cancelling…"
        tone="danger"
        pending={change.isPending}
        onConfirm={() => {
          if (cancelling) act(cancelling, 'cancel', 'Membership cancelled')
        }}
      />
    </>
  )
}
