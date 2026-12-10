import { GraduationCap, Plus } from 'lucide-react'
import { useState } from 'react'
import { formatInTimeZone } from 'date-fns-tz'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import type { Coach, LessonType } from '@/features/coaches/api'
import { CoachPanel } from '@/features/coaches/components/CoachPanel'
import { LessonTypePanel } from '@/features/coaches/components/LessonTypePanel'
import { clock, lessonLength, weekdayName } from '@/features/coaches/format'
import { useCoaches, useLessonTypes, useMyLessons } from '@/features/coaches/hooks'
import { ActiveBadge } from '@/features/facilities/components/ActiveBadge'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { useMembers } from '@/features/memberships/hooks'
import { useCanManageMemberships } from '@/features/memberships/permissions'
import { formatSlotLabel } from '@/lib/slots'
import { formatMoney } from '@/lib/money'
import { clubToday } from '@/lib/zoned-time'

function MyLessons() {
  const org = useCurrentOrg()
  const today = clubToday(org.timezone)
  const lessons = useMyLessons(org.orgId, today, true)
  return (
    <AppPage title="My lessons" subtitle="Your lessons for the next two weeks.">
      <Card>
        {lessons.isPending ? (
          <PageLoading label="Loading your lessons…" />
        ) : lessons.isError ? (
          <PageError
            message="We couldn’t load your lessons."
            retryLabel="Try again"
            onRetry={() => {
              void lessons.refetch()
            }}
          />
        ) : lessons.data.filter((l) => l.status === 'confirmed').length === 0 ? (
          <EmptyState
            icon={<GraduationCap />}
            title="No lessons booked"
            description="Lessons members book with you appear here."
          />
        ) : (
          <ul aria-label="Your lessons" className="flex flex-col divide-y divide-border">
            {lessons.data
              .filter((l) => l.status === 'confirmed')
              .map((l) => (
                <li key={l.bookingId} className="flex flex-col gap-1 py-3 text-sm">
                  <span className="font-semibold">
                    {formatInTimeZone(l.start, org.timezone, 'EEE, MMM d')} ·{' '}
                    {formatSlotLabel(l.start, l.end, org.timezone)}
                  </span>
                  <span>
                    {l.studentName} · {l.lessonName}
                  </span>
                  <span className="text-muted-foreground">{l.courtName}</span>
                </li>
              ))}
          </ul>
        )}
      </Card>
    </AppPage>
  )
}

/** Console coaches and lesson types. Owner/admin edit; front desk reads; a coach sees their lessons. */
export function CoachesPage() {
  const org = useCurrentOrg()
  if (org.role === 'coach') return <MyLessons />
  return <ClubCoaches />
}

function ClubCoaches() {
  const org = useCurrentOrg()
  const canEdit = useCanManageMemberships()
  const coaches = useCoaches(org.orgId)
  const lessons = useLessonTypes(org.orgId)
  const members = useMembers(org.orgId)
  const types = useFacilityTypes()
  const [coachPanel, setCoachPanel] = useState<Coach | 'new' | null>(null)
  const [lessonPanel, setLessonPanel] = useState<LessonType | 'new' | null>(null)
  const sports = org.enabledFeatures
    .filter((k) => k !== 'gym')
    .map((key) => ({ key, name: facilityTypeName(types.data, key) }))
  const sportNames = (keys: readonly string[]) =>
    keys.map((k) => facilityTypeName(types.data, k)).join(', ')
  const candidates = (members.data ?? [])
    .filter((m) => m.role === 'coach' && !(coaches.data ?? []).some((c) => c.userId === m.userId))
    .map((m) => ({ userId: m.userId, name: m.name }))
  const hours = (c: Coach) =>
    c.availability.length === 0
      ? 'No hours set'
      : c.availability
          .map((w) => `${weekdayName(w.weekday)} ${clock(w.start)}–${clock(w.end)}`)
          .join(', ')

  return (
    <AppPage
      title="Coaches"
      subtitle="Who teaches, when, and the lessons members can book."
      actions={
        canEdit && sports.length > 0 ? (
          <>
            <Button
              variant="outline"
              onClick={() => {
                setLessonPanel('new')
              }}
            >
              <Plus aria-hidden="true" />
              Add lesson
            </Button>
            <Button
              onClick={() => {
                setCoachPanel('new')
              }}
            >
              <Plus aria-hidden="true" />
              Add coach
            </Button>
          </>
        ) : null
      }
    >
      <Card>
        <CardHeader title="Coaches" />
        {coaches.isPending ? (
          <PageLoading label="Loading coaches…" />
        ) : coaches.isError ? (
          <PageError
            message="We couldn’t load the coaches."
            retryLabel="Try again"
            onRetry={() => {
              void coaches.refetch()
            }}
          />
        ) : (
          <DataTable
            caption="Coaches"
            rows={coaches.data}
            rowKey={(c) => c.id}
            emptyTitle="No coaches yet"
            emptyDescription={
              canEdit
                ? 'Add a coach to let members book lessons. People need the coach role first.'
                : 'The club hasn’t added coaches yet.'
            }
            columns={[
              { id: 'name', header: 'Coach', cell: (c) => c.name, sortValue: (c) => c.name },
              { id: 'sports', header: 'Teaches', cell: (c) => sportNames(c.facilityTypes) },
              { id: 'hours', header: 'Weekly hours', cell: hours },
              { id: 'status', header: 'Status', cell: (c) => <ActiveBadge active={c.active} /> },
            ]}
            {...(canEdit
              ? {
                  rowActions: (c: Coach) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${c.name}`}
                      onClick={() => {
                        setCoachPanel(c)
                      }}
                    >
                      Edit
                    </Button>
                  ),
                }
              : {})}
          />
        )}
      </Card>

      <Card>
        <CardHeader title="Lessons" />
        {lessons.isPending ? (
          <PageLoading label="Loading lessons…" />
        ) : lessons.isError ? (
          <PageError
            message="We couldn’t load the lessons."
            retryLabel="Try again"
            onRetry={() => {
              void lessons.refetch()
            }}
          />
        ) : (
          <DataTable
            caption="Lessons"
            rows={lessons.data}
            rowKey={(l) => l.id}
            emptyTitle="No lessons yet"
            emptyDescription={
              canEdit
                ? 'Add a lesson with its length and price.'
                : 'The club hasn’t added lessons yet.'
            }
            columns={[
              { id: 'name', header: 'Lesson', cell: (l) => l.name, sortValue: (l) => l.name },
              { id: 'sport', header: 'Sport', cell: (l) => sportNames([l.facilityType]) },
              { id: 'length', header: 'Length', cell: (l) => lessonLength(l.minutes) },
              {
                id: 'price',
                header: 'Price',
                align: 'right',
                cell: (l) => (
                  <span className="tabular-nums">{formatMoney(l.price, l.currency)}</span>
                ),
                sortValue: (l) => l.price,
              },
              { id: 'status', header: 'Status', cell: (l) => <ActiveBadge active={l.active} /> },
            ]}
            {...(canEdit
              ? {
                  rowActions: (l: LessonType) => (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${l.name}`}
                      onClick={() => {
                        setLessonPanel(l)
                      }}
                    >
                      Edit
                    </Button>
                  ),
                }
              : {})}
          />
        )}
      </Card>

      {coachPanel !== null ? (
        <CoachPanel
          orgId={org.orgId}
          coach={coachPanel === 'new' ? null : coachPanel}
          candidates={candidates}
          sports={sports}
          onClose={() => {
            setCoachPanel(null)
          }}
        />
      ) : null}
      {lessonPanel !== null ? (
        <LessonTypePanel
          orgId={org.orgId}
          currency={org.currency}
          lessonType={lessonPanel === 'new' ? null : lessonPanel}
          sports={sports}
          onClose={() => {
            setLessonPanel(null)
          }}
        />
      ) : null}
    </AppPage>
  )
}
