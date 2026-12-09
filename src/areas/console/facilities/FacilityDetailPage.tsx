import { ArrowLeft, Ban, CalendarOff, Pencil, Plus, RotateCcw, Archive, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import {
  describeFacilityError,
  type Facility,
  type Resource,
  type ResourceBlock,
} from '@/features/facilities/api'
import { ActiveBadge } from '@/features/facilities/components/ActiveBadge'
import { BlockPanel } from '@/features/facilities/components/BlockPanel'
import { FacilityPanel } from '@/features/facilities/components/FacilityPanel'
import { ResourcePanel } from '@/features/facilities/components/ResourcePanel'
import {
  useFacility,
  useRemoveBlock,
  useResources,
  useUpcomingBlocks,
  useUpdateFacility,
  useUpdateResource,
} from '@/features/facilities/hooks'
import { useCanManageFacilities } from '@/features/facilities/permissions'
import { describeAttributes, type FacilityTypeConfig } from '@/features/facility-types/config'
import {
  facilityTypeConfig,
  facilityTypeName,
  useFacilityTypes,
} from '@/features/facility-types/hooks'
import { useConsoleBasePath } from '@/features/support/support-context'
import { formatClubRange } from '@/lib/zoned-time'
import { HoursCard } from '@/features/pricing/components/HoursCard'
import { PricesCard } from '@/features/pricing/components/PricesCard'
import { FeatureUnavailable } from './FeatureUnavailable'

type Dialog =
  | { kind: 'none' }
  | { kind: 'edit-facility' }
  | { kind: 'archive-facility' }
  | { kind: 'add-resource' }
  | { kind: 'edit-resource'; resource: Resource }
  | { kind: 'archive-resource'; resource: Resource }
  | { kind: 'add-block'; resourceId?: string }
  | { kind: 'remove-block'; block: ResourceBlock }

/** One facility: its courts (or studios, areas…) and upcoming maintenance blocks. */
export function FacilityDetailPage() {
  const org = useCurrentOrg()
  const { facilityType = '', facilityId = '' } = useParams()
  if (!org.enabledFeatures.includes(facilityType)) return <FeatureUnavailable />
  return <FacilityDetail key={facilityId} facilityType={facilityType} facilityId={facilityId} />
}

function FacilityDetail({
  facilityType,
  facilityId,
}: {
  facilityType: string
  facilityId: string
}) {
  const org = useCurrentOrg()
  const base = useConsoleBasePath()
  const types = useFacilityTypes()
  const facility = useFacility(org.orgId, facilityId)
  const typeName = facilityTypeName(types.data, facilityType)
  const listPath = `${base}/facilities/${facilityType}`
  const backLink = (
    <Link
      to={listPath}
      className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-primary underline-offset-4 hover:underline"
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      All {typeName} facilities
    </Link>
  )

  if (facility.isPending) {
    return (
      <AppPage title={typeName}>
        <PageLoading label="Loading facility…" />
      </AppPage>
    )
  }
  if (facility.isError) {
    return (
      <AppPage title={typeName}>
        <PageError
          message="Couldn’t load this facility."
          retryLabel="Try again"
          onRetry={() => void facility.refetch()}
        />
      </AppPage>
    )
  }
  // Hidden by RLS, another club's, another feature's, or doesn't exist: same answer.
  if (facility.data?.facilityType !== facilityType) {
    return (
      <AppPage title="Facility not found">
        {backLink}
        <Card>
          <EmptyState
            title="This facility isn’t available"
            description="It may have been removed, or it belongs to a feature that’s turned off."
          />
        </Card>
      </AppPage>
    )
  }
  return (
    <FacilityContent
      facility={facility.data}
      typeName={typeName}
      config={facilityTypeConfig(types.data, facilityType)}
      backLink={backLink}
    />
  )
}

function FacilityContent({
  facility,
  typeName,
  config,
  backLink,
}: {
  facility: Facility
  typeName: string
  config: FacilityTypeConfig
  backLink: React.ReactNode
}) {
  const org = useCurrentOrg()
  const canManage = useCanManageFacilities()
  const resources = useResources(facility.id)
  const resourceIds = useMemo(() => resources.data?.map((r) => r.id), [resources.data])
  const blocks = useUpcomingBlocks(facility.id, resourceIds)
  const updateFacility = useUpdateFacility()
  const updateResource = useUpdateResource()
  const removeBlock = useRemoveBlock()
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' })
  const [dialogError, setDialogError] = useState<string | null>(null)
  const close = () => {
    setDialog({ kind: 'none' })
    setDialogError(null)
  }
  const noun = config.resource.singular
  const plural = config.resource.plural
  const activeResources = resources.data?.filter((r) => r.active) ?? []
  const resourceName = (id: string) => resources.data?.find((r) => r.id === id)?.name ?? noun
  const canEdit = canManage && facility.active

  const run = async (action: () => Promise<unknown>, success: string) => {
    setDialogError(null)
    try {
      await action()
      toast.success(success)
      close()
    } catch (error) {
      setDialogError(describeFacilityError(error))
    }
  }

  const actions = canManage ? (
    <>
      {facility.active ? (
        <Button
          variant="outline"
          onClick={() => {
            setDialog({ kind: 'edit-facility' })
          }}
        >
          <Pencil aria-hidden="true" />
          Edit details
        </Button>
      ) : null}
      <Button
        variant="outline"
        onClick={() => {
          if (facility.active) setDialog({ kind: 'archive-facility' })
          else
            void run(
              () => updateFacility.mutateAsync({ id: facility.id, active: true }),
              `${facility.name} restored`,
            )
        }}
      >
        {facility.active ? <Archive aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
        {facility.active ? 'Archive' : 'Restore'}
      </Button>
    </>
  ) : null

  return (
    <AppPage
      title={facility.name}
      subtitle={[typeName, facility.location].filter(Boolean).join(' · ')}
      actions={actions}
    >
      {backLink}
      {!facility.active ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-panel bg-surface-muted px-4 py-3 text-sm"
        >
          <Archive aria-hidden="true" className="size-4" />
          This facility is archived. Members can’t see or book it. Restore it to make changes.
        </p>
      ) : null}

      <Card aria-labelledby="resources-title">
        <CardHeader
          titleId="resources-title"
          title={plural}
          actions={
            canEdit && resources.data && resources.data.length > 0 ? (
              <Button
                size="sm"
                onClick={() => {
                  setDialog({ kind: 'add-resource' })
                }}
              >
                <Plus aria-hidden="true" />
                Add {noun.toLowerCase()}
              </Button>
            ) : null
          }
        />
        {resources.isPending ? (
          <PageLoading label={`Loading ${plural.toLowerCase()}…`} />
        ) : resources.isError ? (
          <PageError
            message={`Couldn’t load ${plural.toLowerCase()}.`}
            retryLabel="Try again"
            onRetry={() => void resources.refetch()}
          />
        ) : resources.data.length === 0 ? (
          <EmptyState
            title={`Add your first ${noun.toLowerCase()}`}
            description={
              canEdit
                ? `Members can book each ${noun.toLowerCase()} once opening hours and prices are set.`
                : `No ${plural.toLowerCase()} yet. An owner or admin can add them.`
            }
            action={
              canEdit ? (
                <Button
                  onClick={() => {
                    setDialog({ kind: 'add-resource' })
                  }}
                >
                  <Plus aria-hidden="true" />
                  Add {noun.toLowerCase()}
                </Button>
              ) : null
            }
          />
        ) : (
          <DataTable
            caption={`${plural} in ${facility.name}`}
            rows={resources.data}
            rowKey={(r) => r.id}
            emptyTitle={`No ${plural.toLowerCase()} match`}
            emptyDescription="Try another name."
            columns={[
              {
                id: 'name',
                header: 'Name',
                sortValue: (r) => r.name,
                cell: (r) => <span className="font-medium">{r.name}</span>,
              },
              {
                id: 'details',
                header: 'Details',
                cell: (r) =>
                  describeAttributes(config, r.attributes) || (
                    <span className="text-muted-foreground">Not set</span>
                  ),
              },
              {
                id: 'status',
                header: 'Status',
                sortValue: (r) => (r.active ? 0 : 1),
                cell: (r) => <ActiveBadge active={r.active} />,
              },
            ]}
            {...(canEdit
              ? {
                  rowActions: (r: Resource) => (
                    <div className="flex flex-wrap justify-end gap-1">
                      {r.active ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${r.name}`}
                            onClick={() => {
                              setDialog({ kind: 'edit-resource', resource: r })
                            }}
                          >
                            <Pencil aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Block time on ${r.name}`}
                            onClick={() => {
                              setDialog({ kind: 'add-block', resourceId: r.id })
                            }}
                          >
                            <Ban aria-hidden="true" />
                            Block
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Archive ${r.name}`}
                            onClick={() => {
                              setDialog({ kind: 'archive-resource', resource: r })
                            }}
                          >
                            <Archive aria-hidden="true" />
                            Archive
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`Restore ${r.name}`}
                          onClick={() =>
                            void run(
                              () => updateResource.mutateAsync({ id: r.id, active: true }),
                              `${r.name} restored`,
                            )
                          }
                        >
                          <RotateCcw aria-hidden="true" />
                          Restore
                        </Button>
                      )}
                    </div>
                  ),
                }
              : {})}
          />
        )}
      </Card>

      <HoursCard facility={facility} canEdit={canEdit} timeZone={org.timezone} />
      <PricesCard
        facility={facility}
        resources={resources.data ?? []}
        noun={noun}
        currency={org.currency}
        canEdit={canEdit}
      />

      <Card aria-labelledby="blocks-title">
        <CardHeader
          titleId="blocks-title"
          title="Upcoming blocks"
          actions={
            canEdit && activeResources.length > 0 ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setDialog({ kind: 'add-block' })
                }}
              >
                <CalendarOff aria-hidden="true" />
                Block time
              </Button>
            ) : null
          }
        />
        {blocks.isPending ? (
          <PageLoading label="Loading blocks…" />
        ) : blocks.isError ? (
          <PageError
            message="Couldn’t load blocks."
            retryLabel="Try again"
            onRetry={() => void blocks.refetch()}
          />
        ) : blocks.data.length === 0 ? (
          <EmptyState
            icon={<CalendarOff />}
            title="No upcoming blocks"
            description={`Block a ${noun.toLowerCase()} for maintenance or an event so members can’t book it.`}
          />
        ) : (
          <DataTable
            caption={`Upcoming blocks in ${facility.name}`}
            rows={blocks.data}
            rowKey={(b) => b.id}
            emptyTitle="No blocks match"
            emptyDescription="Try another search."
            columns={[
              {
                id: 'when',
                header: 'When',
                sortValue: (b) => b.start.getTime(),
                cell: (b) => formatClubRange(b.start, b.end, org.timezone),
              },
              {
                id: 'resource',
                header: noun,
                sortValue: (b) => resourceName(b.resourceId),
                cell: (b) => resourceName(b.resourceId),
              },
              { id: 'reason', header: 'Reason', sortValue: (b) => b.reason, cell: (b) => b.reason },
            ]}
            {...(canEdit
              ? {
                  rowActions: (b: ResourceBlock) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Remove block on ${resourceName(b.resourceId)}, ${formatClubRange(b.start, b.end, org.timezone)}`}
                      onClick={() => {
                        setDialog({ kind: 'remove-block', block: b })
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                      Remove
                    </Button>
                  ),
                }
              : {})}
          />
        )}
      </Card>

      {dialog.kind === 'edit-facility' ? (
        <FacilityPanel
          orgId={org.orgId}
          facilityType={facility.facilityType}
          typeName={typeName}
          facility={facility}
          onClose={close}
        />
      ) : null}
      {dialog.kind === 'add-resource' || dialog.kind === 'edit-resource' ? (
        <ResourcePanel
          facility={facility}
          config={config}
          {...(dialog.kind === 'edit-resource' ? { resource: dialog.resource } : {})}
          nextSortOrder={
            (resources.data?.reduce((max, r) => Math.max(max, r.sortOrder), 0) ?? 0) + 1
          }
          onClose={close}
        />
      ) : null}
      {dialog.kind === 'add-block' ? (
        <BlockPanel
          orgId={org.orgId}
          timeZone={org.timezone}
          resources={activeResources}
          noun={noun}
          {...(dialog.resourceId ? { initialResourceId: dialog.resourceId } : {})}
          onClose={close}
        />
      ) : null}
      <ConfirmDialog
        open={dialog.kind === 'archive-facility'}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title={`Archive ${facility.name}?`}
        description={`Members won’t see it or be able to book its ${plural.toLowerCase()}. Nothing is deleted, and you can restore it at any time.`}
        confirmLabel="Archive facility"
        pendingLabel="Archiving…"
        tone="danger"
        pending={updateFacility.isPending}
        error={dialogError}
        onConfirm={() =>
          void run(
            () => updateFacility.mutateAsync({ id: facility.id, active: false }),
            `${facility.name} archived`,
          )
        }
      />
      <ConfirmDialog
        open={dialog.kind === 'archive-resource'}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title={dialog.kind === 'archive-resource' ? `Archive ${dialog.resource.name}?` : ''}
        description={`Members won’t be able to book it. Nothing is deleted, and you can restore it at any time.`}
        confirmLabel={`Archive ${noun.toLowerCase()}`}
        pendingLabel="Archiving…"
        tone="danger"
        pending={updateResource.isPending}
        error={dialogError}
        onConfirm={() => {
          if (dialog.kind !== 'archive-resource') return
          const { resource } = dialog
          void run(
            () => updateResource.mutateAsync({ id: resource.id, active: false }),
            `${resource.name} archived`,
          )
        }}
      />
      <ConfirmDialog
        open={dialog.kind === 'remove-block'}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title="Remove this block?"
        description={
          dialog.kind === 'remove-block'
            ? `${resourceName(dialog.block.resourceId)} will be bookable again on ${formatClubRange(dialog.block.start, dialog.block.end, org.timezone)}.`
            : ''
        }
        confirmLabel="Remove block"
        pendingLabel="Removing…"
        tone="danger"
        pending={removeBlock.isPending}
        error={dialogError}
        onConfirm={() => {
          if (dialog.kind !== 'remove-block') return
          const { block } = dialog
          void run(() => removeBlock.mutateAsync(block.id), 'Block removed')
        }}
      />
    </AppPage>
  )
}
