import { Building2, ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { ActiveBadge } from '@/features/facilities/components/ActiveBadge'
import { FacilityPanel } from '@/features/facilities/components/FacilityPanel'
import { useFacilities } from '@/features/facilities/hooks'
import { useCanManageFacilities } from '@/features/facilities/permissions'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { useFromPrice } from '@/features/pricing/hooks'
import { useConsoleBasePath } from '@/features/support/support-context'
import { formatMoney } from '@/lib/money'
import { FeatureUnavailable } from './FeatureUnavailable'

/**
 * Facilities of one feature (Tennis, Pickleball…). Only for features the super admin turned on
 * for this club (ADR-005); RLS blocks the data regardless of this page.
 */
export function FacilityFeaturePage() {
  const org = useCurrentOrg()
  const { facilityType = '' } = useParams()
  const enabled = org.enabledFeatures.includes(facilityType)
  if (!enabled) return <FeatureUnavailable />
  return <FacilityList key={facilityType} facilityType={facilityType} />
}

function FacilityList({ facilityType }: { facilityType: string }) {
  const org = useCurrentOrg()
  const base = useConsoleBasePath()
  const navigate = useNavigate()
  const types = useFacilityTypes()
  const canManage = useCanManageFacilities()
  const facilities = useFacilities(org.orgId, facilityType)
  const fromPrice = useFromPrice(org.orgId, facilityType)
  const [adding, setAdding] = useState(false)
  const typeName = facilityTypeName(types.data, facilityType)
  const detailPath = (id: string) => `${base}/facilities/${facilityType}/${id}`

  const addButton = canManage ? (
    <Button
      onClick={() => {
        setAdding(true)
      }}
    >
      <Plus aria-hidden="true" />
      Add facility
    </Button>
  ) : null

  return (
    <AppPage
      title={typeName}
      subtitle={
        typeof fromPrice.data === 'number'
          ? `${typeName} facilities and their courts. From ${formatMoney(fromPrice.data, org.currency)} an hour.`
          : `${typeName} facilities and their courts.`
      }
      actions={addButton}
    >
      <Card aria-label={`${typeName} facilities`}>
        {facilities.isPending ? (
          <PageLoading label="Loading facilities…" />
        ) : facilities.isError ? (
          <PageError
            message="Couldn’t load facilities."
            retryLabel="Try again"
            onRetry={() => void facilities.refetch()}
          />
        ) : facilities.data.length === 0 ? (
          <EmptyState
            icon={<Building2 />}
            title="No facilities yet"
            description={
              canManage
                ? `Add a facility, then add its courts so members can book them.`
                : 'An owner or admin can add facilities here.'
            }
            action={addButton}
          />
        ) : (
          <DataTable
            caption={`${typeName} facilities`}
            rows={facilities.data}
            rowKey={(f) => f.id}
            emptyTitle="No facilities match"
            emptyDescription="Try another name."
            columns={[
              {
                id: 'name',
                header: 'Name',
                sortValue: (f) => f.name,
                cell: (f) => (
                  <Link
                    to={detailPath(f.id)}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {f.name}
                  </Link>
                ),
              },
              {
                id: 'location',
                header: 'Location',
                sortValue: (f) => f.location ?? '',
                cell: (f) => f.location ?? <span className="text-muted-foreground">Not set</span>,
              },
              {
                id: 'status',
                header: 'Status',
                sortValue: (f) => (f.active ? 0 : 1),
                cell: (f) => <ActiveBadge active={f.active} />,
              },
            ]}
            rowActions={(f) => (
              <Button asChild variant="ghost" size="sm">
                <Link to={detailPath(f.id)} aria-label={`Open ${f.name}`}>
                  Open
                  <ChevronRight aria-hidden="true" />
                </Link>
              </Button>
            )}
          />
        )}
      </Card>
      {adding ? (
        <FacilityPanel
          orgId={org.orgId}
          facilityType={facilityType}
          typeName={typeName}
          onClose={() => {
            setAdding(false)
          }}
          onCreated={(id) => void navigate(detailPath(id))}
        />
      ) : null}
    </AppPage>
  )
}
