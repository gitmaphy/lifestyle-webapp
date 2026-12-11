import { GraduationCap } from 'lucide-react'
import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { DateBar } from '@/features/booking/components/DateBar'
import { clampDate, shiftDate } from '@/features/booking/grid'
import { describeLessonError, type LessonTime } from '@/features/coaches/api'
import { BookTabs } from '@/features/coaches/components/BookTabs'
import { lessonLength } from '@/features/coaches/format'
import { useBookLesson, useCoaches, useLessonTimes, useLessonTypes } from '@/features/coaches/hooks'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { useOrgSettings } from '@/features/org-settings/hooks'
import { formatMoney } from '@/lib/money'
import { formatSlotLabel } from '@/lib/slots'
import { cn } from '@/lib/utils'
import { clubToday } from '@/lib/zoned-time'
import { formatInTimeZone } from 'date-fns-tz'

/** Member Coaches tab: choose a coach, a lesson, a day and a time; the court comes with it. */
export function CoachesPage() {
  const org = useCurrentOrg()
  const navigate = useNavigate()
  const coaches = useCoaches(org.orgId)
  const lessonTypes = useLessonTypes(org.orgId)
  const settings = useOrgSettings(org.orgId)
  const types = useFacilityTypes()
  const today = clubToday(org.timezone)
  const maxDate = shiftDate(today, settings.data?.advanceDays ?? 0)
  const [coachId, setCoachId] = useState('')
  const [typeId, setTypeId] = useState('')
  const [date, setDate] = useState(today)
  const [time, setTime] = useState<LessonTime | null>(null)
  const [confirming, setConfirming] = useState(false)
  const book = useBookLesson(org.orgId)
  const base = useId().replace(/:/g, '')

  const active = (coaches.data ?? []).filter((c) => c.active)
  const coach = active.find((c) => c.id === coachId)
  const options = (lessonTypes.data ?? []).filter(
    (l) => l.active && coach?.facilityTypes.includes(l.facilityType),
  )
  const lesson = options.find((l) => l.id === typeId)
  const day = clampDate(date, today, maxDate)
  const times = useLessonTimes(org.orgId, coach ? coachId : '', lesson ? typeId : '', day)

  const when = (t: LessonTime) =>
    `${formatInTimeZone(t.start, org.timezone, 'EEE, MMM d')}, ${formatSlotLabel(t.start, t.end, org.timezone)}`

  return (
    <AppPage title="Book a lesson">
      <BookTabs orgId={org.orgId} slug={org.slug} today={clubToday(org.timezone)} />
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
      ) : active.length === 0 ? (
        <Card>
          <EmptyState
            icon={<GraduationCap />}
            title="No coaches yet"
            description="This club hasn’t added coaches. Check back later."
          />
        </Card>
      ) : (
        <>
          <Card>
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-2 text-base font-semibold">Choose a coach</legend>
              {active.map((c) => (
                <label
                  key={c.id}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-start gap-3 rounded-control border p-3',
                    c.id === coachId ? 'border-primary bg-primary-soft' : 'border-border',
                  )}
                >
                  <input
                    type="radio"
                    name={`${base}-coach`}
                    className="mt-1 size-5 accent-primary"
                    checked={c.id === coachId}
                    onChange={() => {
                      setCoachId(c.id)
                      setTypeId('')
                      setTime(null)
                    }}
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {c.facilityTypes.map((k) => facilityTypeName(types.data, k)).join(', ')}
                    </span>
                    {c.bio ? <span className="text-sm">{c.bio}</span> : null}
                  </span>
                </label>
              ))}
            </fieldset>
          </Card>

          {coach ? (
            <Card>
              {options.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {coach.name} has no lessons to book yet.
                </p>
              ) : (
                <fieldset className="flex flex-col gap-3">
                  <legend className="mb-2 text-base font-semibold">Choose a lesson</legend>
                  {options.map((l) => (
                    <label key={l.id} className="flex min-h-11 items-center gap-3 text-sm">
                      <input
                        type="radio"
                        name={`${base}-lesson`}
                        className="size-5 accent-primary"
                        checked={l.id === typeId}
                        onChange={() => {
                          setTypeId(l.id)
                          setTime(null)
                        }}
                      />
                      <span>
                        <span className="font-medium">{l.name}</span> · {lessonLength(l.minutes)} ·{' '}
                        <span className="tabular-nums">{formatMoney(l.price, l.currency)}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}
            </Card>
          ) : null}

          {coach && lesson ? (
            <Card>
              <DateBar
                date={day}
                min={today}
                max={maxDate}
                onChange={(d) => {
                  setDate(d)
                  setTime(null)
                }}
              />
              <div className="mt-4">
                {times.isPending ? (
                  <p role="status" className="text-sm text-muted-foreground">
                    Finding free times…
                  </p>
                ) : times.isError ? (
                  <p role="alert" className="text-sm text-danger">
                    We couldn’t load the times. Please try again.
                  </p>
                ) : times.data.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No free times on this day. Try another day.
                  </p>
                ) : (
                  <ul aria-label="Free times" className="grid gap-2 sm:grid-cols-2">
                    {times.data.map((t) => {
                      const picked = time?.start.getTime() === t.start.getTime()
                      return (
                        <li key={t.start.toISOString()}>
                          <button
                            type="button"
                            aria-pressed={picked}
                            onClick={() => {
                              book.reset()
                              setTime(picked ? null : t)
                            }}
                            className={cn(
                              'flex min-h-12 w-full flex-col items-start rounded-control border px-3 py-2 text-left text-sm',
                              picked
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border hover:bg-surface-muted',
                            )}
                          >
                            <span className="font-medium tabular-nums">
                              {formatSlotLabel(t.start, t.end, org.timezone)}
                            </span>
                            <span>{t.resourceName}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </Card>
          ) : null}

          {coach && lesson && time ? (
            <Card>
              <CardHeader title="Your lesson" />
              <p className="text-sm">
                {lesson.name} with {coach.name}, {when(time)}, {time.resourceName}.
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                <span className="tabular-nums">{formatMoney(lesson.price, lesson.currency)}</span>,
                court included. Pay at the club.
              </p>
              <div className="mt-4">
                <Button
                  onClick={() => {
                    book.reset()
                    setConfirming(true)
                  }}
                >
                  Book lesson
                </Button>
              </div>
            </Card>
          ) : null}
        </>
      )}

      <ConfirmDialog
        open={confirming}
        onOpenChange={(open) => {
          if (!open) setConfirming(false)
        }}
        title="Book this lesson?"
        description={
          coach && lesson && time ? (
            <p>
              {lesson.name} with {coach.name}, {when(time)}, {time.resourceName}.{' '}
              {formatMoney(lesson.price, lesson.currency)}, paid at the club. You can cancel before
              the club’s cut-off.
            </p>
          ) : null
        }
        confirmLabel="Book lesson"
        cancelLabel="Go back"
        pendingLabel="Booking…"
        pending={book.isPending}
        error={book.isError ? describeLessonError(book.error) : null}
        onConfirm={() => {
          if (!coach || !lesson || !time || book.isPending) return
          book.mutate(
            { coachId: coach.id, lessonTypeId: lesson.id, time },
            {
              onSuccess: () => {
                toast.success('Lesson booked')
                setConfirming(false)
                void navigate(`/c/${org.slug}/bookings`)
              },
              onError: () => {
                setTime(null)
              },
            },
          )
        }}
      />
    </AppPage>
  )
}
