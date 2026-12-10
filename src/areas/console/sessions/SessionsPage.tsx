import { formatInTimeZone } from 'date-fns-tz'
import { Plus, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { useCanManageMemberships } from '@/features/memberships/permissions'
import { describeSessionError, type ClubSession } from '@/features/sessions/api'
import { AttendeesPanel } from '@/features/sessions/components/AttendeesPanel'
import { SessionPanel } from '@/features/sessions/components/SessionPanel'
import { kindLabel, placesText } from '@/features/sessions/format'
import { useCancelSession, useSessions, useVenues } from '@/features/sessions/hooks'
import { formatMoney } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'
import { clubToday } from '@/lib/zoned-time'

/** Console: classes, clinics and open plays for the next two weeks, with who's coming. */
export function SessionsPage() {
  const org = useCurrentOrg()
  const canEdit = useCanManageMemberships()
  const today = clubToday(org.timezone)
  const sessions = useSessions(org.orgId, today)
  const venues = useVenues(org.orgId)
  const types = useFacilityTypes()
  const cancel = useCancelSession(org.orgId)
  const [creating, setCreating] = useState(false)
  const [viewing, setViewing] = useState<ClubSession | null>(null)
  const [cancelling, setCancelling] = useState<ClubSession | null>(null)
  const openVenues = (venues.data ?? []).filter((v) => org.enabledFeatures.includes(v.facilityType))
  const when = (s: ClubSession) =>
    `${formatInTimeZone(s.start, org.timezone, 'EEE, MMM d')}, ${formatSlotLabel(s.start, s.end, org.timezone)}`
  const rows = (sessions.data ?? []).filter((s) => !s.cancelled)

  return (
    <AppPage
      title="Classes & open plays"
      subtitle="Sessions for the next two weeks, with places and waitlists."
      actions={
        canEdit && openVenues.length > 0 ? (
          <Button
            onClick={() => {
              setCreating(true)
            }}
          >
            <Plus aria-hidden="true" />
            Schedule session
          </Button>
        ) : null
      }
    >
      <Card>
        {sessions.isPending ? (
          <PageLoading label="Loading sessions…" />
        ) : sessions.isError ? (
          <PageError
            message="We couldn’t load the sessions."
            retryLabel="Try again"
            onRetry={() => {
              void sessions.refetch()
            }}
          />
        ) : !venues.isPending && openVenues.length === 0 && rows.length === 0 ? (
          <EmptyState
            icon={<UsersRound />}
            title="No facilities yet"
            description="Add a facility first, then schedule classes and open plays in it."
          />
        ) : (
          <DataTable
            caption="Sessions"
            rows={rows}
            rowKey={(s) => s.id}
            emptyTitle="No sessions scheduled"
            emptyDescription={
              canEdit
                ? 'Schedule a class or open play for members to join.'
                : 'The club hasn’t scheduled sessions yet.'
            }
            columns={[
              { id: 'when', header: 'When', cell: when, sortValue: (s) => s.start.getTime() },
              {
                id: 'title',
                header: 'Session',
                cell: (s) => (
                  <span>
                    {s.title}
                    <span className="block text-xs text-muted-foreground">
                      {kindLabel(s.kind)} · {facilityTypeName(types.data, s.facilityType)}
                      {s.courtName ? ` · ${s.courtName}` : ''}
                    </span>
                  </span>
                ),
              },
              { id: 'places', header: 'Places', cell: placesText },
              {
                id: 'price',
                header: 'Price',
                align: 'right',
                cell: (s) =>
                  s.price === 0 ? (
                    'Free'
                  ) : (
                    <span className="tabular-nums">{formatMoney(s.price, s.currency)}</span>
                  ),
              },
            ]}
            rowActions={(s: ClubSession) => (
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Attendees: ${s.title}, ${when(s)}`}
                  onClick={() => {
                    setViewing(s)
                  }}
                >
                  Attendees
                </Button>
                {canEdit ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Cancel ${s.title}, ${when(s)}`}
                    onClick={() => {
                      cancel.reset()
                      setCancelling(s)
                    }}
                  >
                    Cancel
                  </Button>
                ) : null}
              </div>
            )}
          />
        )}
      </Card>

      {creating ? (
        <SessionPanel
          orgId={org.orgId}
          currency={org.currency}
          timeZone={org.timezone}
          venues={openVenues}
          sportName={(k) => facilityTypeName(types.data, k)}
          onClose={() => {
            setCreating(false)
          }}
        />
      ) : null}
      {viewing ? (
        <AttendeesPanel
          orgId={org.orgId}
          session={viewing}
          when={when(viewing)}
          onClose={() => {
            setViewing(null)
          }}
        />
      ) : null}
      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(open) => {
          if (!open) setCancelling(null)
        }}
        tone="danger"
        title={cancelling ? `Cancel ${cancelling.title}?` : 'Cancel session?'}
        description={
          cancelling ? (
            <p>
              {when(cancelling)}. Everyone who joined or is waiting is told, and the court is freed.
              This can’t be undone.
            </p>
          ) : null
        }
        confirmLabel="Cancel session"
        cancelLabel="Keep session"
        pendingLabel="Cancelling…"
        pending={cancel.isPending}
        error={cancel.isError ? describeSessionError(cancel.error) : null}
        onConfirm={() => {
          if (!cancelling || cancel.isPending) return
          cancel.mutate(cancelling.id, {
            onSuccess: () => {
              toast.success('Session cancelled')
              setCancelling(null)
            },
          })
        }}
      />
    </AppPage>
  )
}
