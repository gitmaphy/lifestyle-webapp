import { ArrowLeft, BadgeCheck, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { ActiveBadge } from '@/features/facilities/components/ActiveBadge'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { describeMembershipError, type Plan } from '@/features/memberships/api'
import { PlanPanel } from '@/features/memberships/components/PlanPanel'
import { kindLabel, planLength } from '@/features/memberships/format'
import { usePlans, useSetPlanActive } from '@/features/memberships/hooks'
import { useCanManageMemberships } from '@/features/memberships/permissions'
import { useConsoleBasePath } from '@/features/support/support-context'
import { formatMoney } from '@/lib/money'

/** Membership plans: type, length, price, sports with free hours; add, edit, archive, restore. */
export function PlansPage() {
  const org = useCurrentOrg()
  const base = useConsoleBasePath()
  const canEdit = useCanManageMemberships()
  const plans = usePlans(org.orgId)
  const types = useFacilityTypes()
  const setActive = useSetPlanActive(org.orgId)
  const [editing, setEditing] = useState<Plan | 'new' | null>(null)
  const sports = org.enabledFeatures.map((key) => ({
    key,
    name: facilityTypeName(types.data, key),
  }))

  function sportsText(p: Plan): string {
    return p.features
      .map((f) => {
        const name = facilityTypeName(types.data, f.facilityType)
        return f.freeHours > 0 ? `${name} (${String(f.freeHours)} free h/month)` : name
      })
      .join(', ')
  }

  return (
    <AppPage
      title="Membership plans"
      subtitle="What members can buy, how long it lasts and what it includes."
      actions={
        <>
          <Button asChild variant="ghost">
            <Link to={`${base}/members`}>
              <ArrowLeft aria-hidden="true" />
              Members
            </Link>
          </Button>
          {canEdit && sports.length > 0 ? (
            <Button
              onClick={() => {
                setEditing('new')
              }}
            >
              <Plus aria-hidden="true" />
              Add plan
            </Button>
          ) : null}
        </>
      }
    >
      <Card>
        {plans.isPending ? (
          <PageLoading label="Loading plans…" />
        ) : plans.isError ? (
          <PageError
            message="We couldn’t load the plans."
            retryLabel="Try again"
            onRetry={() => {
              void plans.refetch()
            }}
          />
        ) : sports.length === 0 && plans.data.length === 0 ? (
          <EmptyState
            icon={<BadgeCheck />}
            title="No sports turned on"
            description="Plans include at least one sport. Ask the platform team to turn one on."
          />
        ) : (
          <DataTable
            caption="Membership plans"
            rows={plans.data}
            rowKey={(p) => p.id}
            emptyTitle="No plans yet"
            emptyDescription={
              canEdit
                ? 'Add your first plan to start selling memberships.'
                : 'The club hasn’t added plans yet.'
            }
            columns={[
              { id: 'name', header: 'Plan', cell: (p) => p.name, sortValue: (p) => p.name },
              {
                id: 'kind',
                header: 'Type',
                cell: (p) => kindLabel(p.kind),
                sortValue: (p) => kindLabel(p.kind),
              },
              { id: 'length', header: 'Length', cell: (p) => planLength(p) },
              {
                id: 'price',
                header: 'Price',
                align: 'right',
                cell: (p) => (
                  <span className="tabular-nums">{formatMoney(p.price, p.currency)}</span>
                ),
                sortValue: (p) => p.price,
              },
              { id: 'sports', header: 'Includes', cell: sportsText },
              { id: 'status', header: 'Status', cell: (p) => <ActiveBadge active={p.active} /> },
            ]}
            {...(canEdit
              ? {
                  rowActions: (p: Plan) => (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${p.name}`}
                        onClick={() => {
                          setEditing(p)
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${p.active ? 'Archive' : 'Restore'} ${p.name}`}
                        disabled={setActive.isPending}
                        onClick={() => {
                          setActive.mutate(
                            { id: p.id, active: !p.active },
                            {
                              onSuccess: () =>
                                toast.success(
                                  p.active
                                    ? 'Plan archived. It’s no longer on sale.'
                                    : 'Plan restored',
                                ),
                              onError: (e) => toast.error(describeMembershipError(e)),
                            },
                          )
                        }}
                      >
                        {p.active ? 'Archive' : 'Restore'}
                      </Button>
                    </div>
                  ),
                }
              : {})}
          />
        )}
      </Card>
      {editing ? (
        <PlanPanel
          orgId={org.orgId}
          currency={org.currency}
          sports={sports}
          {...(editing === 'new' ? {} : { plan: editing })}
          onClose={() => {
            setEditing(null)
          }}
        />
      ) : null}
    </AppPage>
  )
}
