import { BadgeCheck } from 'lucide-react'
import { AppPage } from '@/components/layout/page'
import { Card, CardHeader } from '@/components/ui/card'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { ProgressList } from '@/components/ui/progress-list'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import type { MyEntitlements } from '@/features/memberships/api'
import { formatDay, formatHours, kindLabel } from '@/features/memberships/format'
import { useMyEntitlements } from '@/features/memberships/hooks'
import { memberPaymentText } from '@/features/payments/format'
import { usePaymentStates } from '@/features/payments/hooks'
import { clubToday } from '@/lib/zoned-time'

function statusLine(m: MyEntitlements, today: string): string {
  if (m.status === 'frozen') return 'Frozen. Ask the club to unfreeze it.'
  if (m.startsOn > today) return `Starts on ${formatDay(m.startsOn)}.`
  return `Active until ${formatDay(m.endsOn)}.`
}

/** The member's plan, dates, free court hours left this month and punch-card visits. */
export function MembershipPage() {
  const org = useCurrentOrg()
  const mine = useMyEntitlements(org.orgId)
  const payments = usePaymentStates(org.orgId, {
    membershipIds: mine.data ? [mine.data.membershipId] : [],
  })
  const types = useFacilityTypes()
  const today = clubToday(org.timezone)

  if (mine.isPending) return <PageLoading label="Loading your membership…" />
  if (mine.isError) {
    return (
      <PageError
        message="We couldn’t load your membership."
        retryLabel="Try again"
        onRetry={() => {
          void mine.refetch()
        }}
      />
    )
  }
  const m = mine.data
  const withHours = m ? m.sports.filter((s) => s.freeMinutes > 0) : []
  const payment = m ? payments.data?.get(m.membershipId) : undefined

  return (
    <AppPage title="Membership" subtitle="Your plan and what’s left this month.">
      {m === null ? (
        <Card>
          <EmptyState
            icon={<BadgeCheck />}
            title="No membership yet"
            description="Ask the club to add one. With a membership you pay the member price for courts."
          />
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader title={m.planName} />
            <dl className="grid gap-3 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-muted-foreground">Type</dt>
                <dd className="font-medium">{kindLabel(m.planKind)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Dates</dt>
                <dd className="font-medium">
                  {formatDay(m.startsOn)} to {formatDay(m.endsOn)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="font-medium">{statusLine(m, today)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Payment</dt>
                <dd className="font-medium">
                  {payment ? memberPaymentText(payment) : 'Checking…'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Sports included</dt>
                <dd className="font-medium">
                  {m.sports.map((s) => facilityTypeName(types.data, s.facilityType)).join(', ')}
                </dd>
              </div>
            </dl>
          </Card>
          {m.visitsLeft !== null && m.visitsTotal !== null ? (
            <Card>
              <CardHeader title="Visits" />
              <ProgressList
                label="Visits left"
                items={[
                  {
                    label: 'Visits left',
                    value: `${String(m.visitsLeft)} of ${String(m.visitsTotal)}`,
                    percent: (m.visitsLeft / m.visitsTotal) * 100,
                  },
                ]}
              />
              <p className="mt-3 text-sm text-muted-foreground">
                Each booking uses one visit, however long it is. Cancel before the cut-off to get it
                back.
              </p>
            </Card>
          ) : null}
          {withHours.length > 0 ? (
            <Card>
              <CardHeader title="Free court hours this month" />
              <ProgressList
                label="Free court hours left this month"
                items={withHours.map((s) => {
                  const left = Math.max(s.freeMinutes - s.usedMinutes, 0)
                  return {
                    label: facilityTypeName(types.data, s.facilityType),
                    value: `${formatHours(left)} left of ${formatHours(s.freeMinutes)}`,
                    percent: (left / s.freeMinutes) * 100,
                  }
                })}
              />
              <p className="mt-3 text-sm text-muted-foreground">
                Free hours are used first when you book; any time over is charged at the member
                price. They start again on the 1st of each month. Cancel before the cut-off to get
                them back.
              </p>
            </Card>
          ) : null}
        </>
      )}
    </AppPage>
  )
}
