import { formatInTimeZone } from 'date-fns-tz'
import { UsersRound } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { BookTabs } from '@/features/coaches/components/BookTabs'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { describeSessionError, type ClubSession } from '@/features/sessions/api'
import { kindLabel, myStatusText, placesText } from '@/features/sessions/format'
import { useJoinSession, useLeaveSession, useSessions } from '@/features/sessions/hooks'
import { formatMoney } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'
import { clubToday } from '@/lib/zoned-time'

/** Member Open plays tab: classes, clinics and open plays; join, waitlist, leave. */
export function OpenPlaysPage() {
  const org = useCurrentOrg()
  const types = useFacilityTypes()
  const sessions = useSessions(org.orgId, clubToday(org.timezone))
  const join = useJoinSession(org.orgId)
  const leave = useLeaveSession(org.orgId)
  const [leaving, setLeaving] = useState<ClubSession | null>(null)
  const when = (s: ClubSession) =>
    `${formatInTimeZone(s.start, org.timezone, 'EEE, MMM d')}, ${formatSlotLabel(s.start, s.end, org.timezone)}`
  const list = (sessions.data ?? []).filter((s) => !s.cancelled)

  return (
    <AppPage title="Open plays & classes">
      <BookTabs orgId={org.orgId} slug={org.slug} today={clubToday(org.timezone)} />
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
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersRound />}
            title="Nothing scheduled"
            description="The club hasn’t scheduled classes or open plays for the next two weeks."
          />
        </Card>
      ) : (
        <ul aria-label="Sessions" className="flex flex-col gap-4">
          {list.map((s) => {
            const mine = myStatusText(s)
            const full = s.joined >= s.capacity
            return (
              <li key={s.id}>
                <Card>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex flex-col gap-1">
                      <h2 className="text-base font-semibold">{s.title}</h2>
                      <p className="text-sm">{when(s)}</p>
                      <p className="text-sm text-muted-foreground">
                        {kindLabel(s.kind)} · {facilityTypeName(types.data, s.facilityType)} ·{' '}
                        {s.courtName ?? s.facilityName} ·{' '}
                        {s.price === 0
                          ? 'Free'
                          : `${formatMoney(s.price, s.currency)}, pay at the club`}
                      </p>
                      {s.description ? <p className="text-sm">{s.description}</p> : null}
                      <p className="text-sm font-medium">
                        {placesText(s)}
                        {mine ? <span className="text-primary"> · {mine}</span> : null}
                      </p>
                    </div>
                    {s.myStatus ? (
                      <Button
                        variant="outline"
                        disabled={leave.isPending}
                        aria-label={`${s.myStatus === 'joined' ? 'Leave' : 'Leave waitlist:'} ${s.title}, ${when(s)}`}
                        onClick={() => {
                          leave.reset()
                          setLeaving(s)
                        }}
                      >
                        {s.myStatus === 'joined' ? 'Leave' : 'Leave waitlist'}
                      </Button>
                    ) : (
                      <Button
                        disabled={join.isPending}
                        aria-label={`${full ? 'Join waitlist:' : 'Join'} ${s.title}, ${when(s)}`}
                        onClick={() => {
                          join.mutate(s.id, {
                            onSuccess: (status) => {
                              toast.success(
                                status === 'joined'
                                  ? `You’re in: ${s.title}`
                                  : `You’re on the waitlist for ${s.title}`,
                              )
                            },
                            onError: (e) => {
                              toast.error(describeSessionError(e))
                            },
                          })
                        }}
                      >
                        {full ? 'Join waitlist' : 'Join'}
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={leaving !== null}
        onOpenChange={(open) => {
          if (!open) setLeaving(null)
        }}
        title={
          leaving?.myStatus === 'waitlisted'
            ? 'Leave the waitlist?'
            : `Leave ${leaving?.title ?? 'this session'}?`
        }
        description={
          leaving ? (
            <p>
              {when(leaving)}.{' '}
              {leaving.myStatus === 'joined'
                ? 'Your place goes to the next person on the waitlist.'
                : 'You lose your place in line.'}
            </p>
          ) : null
        }
        confirmLabel={leaving?.myStatus === 'waitlisted' ? 'Leave waitlist' : 'Leave session'}
        cancelLabel="Stay"
        pendingLabel="Leaving…"
        pending={leave.isPending}
        error={leave.isError ? describeSessionError(leave.error) : null}
        onConfirm={() => {
          if (!leaving || leave.isPending) return
          leave.mutate(leaving.id, {
            onSuccess: () => {
              toast.success('Done. You’ve left.')
              setLeaving(null)
            },
          })
        }}
      />
    </AppPage>
  )
}
