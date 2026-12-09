import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import type { Facility } from '@/features/facilities/api'
import { clubToday } from '@/lib/zoned-time'
import { generateSlots } from '@/lib/slots'
import { cn } from '@/lib/utils'
import { describePricingError, WEEKDAYS, type DayHours } from '../api'
import { formatMinutes, weekdayName } from '../format'
import { useHours, useSaveHours } from '../hooks'
import { closingMinutes, hoursSchema, SLOT_LENGTHS, toDbEndTime, toInputEndTime } from '../schemas'
import { timeToMinutes } from '@/lib/slots'

type Values = z.input<typeof hoursSchema>

function dayField<K extends 'open' | 'openTime' | 'closeTime'>(index: number, key: K) {
  return `days.${String(index)}.${key}` as `days.${number}.${K}`
}

function toForm(slotMinutes: number, hours: readonly DayHours[]): Values {
  return {
    slotMinutes: String(slotMinutes),
    days: WEEKDAYS.map((weekday) => {
      const day = hours.find((h) => h.weekday === weekday)
      return day
        ? { open: true, openTime: day.openTime, closeTime: toInputEndTime(day.closeTime) }
        : { open: false, openTime: '06:00', closeTime: '22:00' }
    }),
  }
}

/** Weekly opening hours and slot length for one facility (one save for the whole week). */
export function HoursCard({
  facility,
  canEdit,
  timeZone,
}: {
  facility: Facility
  canEdit: boolean
  timeZone: string
}) {
  const hours = useHours(facility.id)
  return (
    <Card aria-labelledby="hours-title">
      <CardHeader titleId="hours-title" title="Opening hours" />
      {hours.isPending ? (
        <PageLoading label="Loading opening hours…" />
      ) : hours.isError ? (
        <PageError
          message="Couldn’t load opening hours."
          retryLabel="Try again"
          onRetry={() => void hours.refetch()}
        />
      ) : canEdit ? (
        <HoursForm facility={facility} hours={hours.data} timeZone={timeZone} />
      ) : (
        <HoursList facility={facility} hours={hours.data} />
      )}
    </Card>
  )
}

function HoursList({ facility, hours }: { facility: Facility; hours: DayHours[] }) {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>Bookings are in {facility.slotMinutes}-minute slots. Times are in the club’s time zone.</p>
      <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-1">
        {WEEKDAYS.map((weekday) => {
          const day = hours.find((h) => h.weekday === weekday)
          return (
            <div key={weekday} className="contents">
              <dt className="font-medium">{weekdayName(weekday)}</dt>
              <dd className={cn(!day && 'text-muted-foreground')}>
                {day
                  ? `${formatMinutes(timeToMinutes(day.openTime) ?? 0)} → ${formatMinutes(closingMinutes(day.closeTime) ?? 0)}`
                  : 'Closed'}
              </dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}

function HoursForm({
  facility,
  hours,
  timeZone,
}: {
  facility: Facility
  hours: DayHours[]
  timeZone: string
}) {
  const save = useSaveHours(facility.id)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values, unknown, z.output<typeof hoursSchema>>({
    resolver: zodResolver(hoursSchema),
    defaultValues: toForm(facility.slotMinutes, hours),
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const values = form.watch()
  const today = clubToday(timeZone)

  const onSubmit = form.handleSubmit(async (data) => {
    setFormError(null)
    const week: DayHours[] = data.days.flatMap((day, index) => {
      const weekday = WEEKDAYS.at(index)
      return day.open && weekday
        ? [{ weekday, openTime: day.openTime, closeTime: toDbEndTime(day.closeTime) }]
        : []
    })
    try {
      await save.mutateAsync({ slotMinutes: data.slotMinutes, hours: week })
      toast.success('Opening hours saved')
      form.reset(values)
    } catch (error) {
      setFormError(describePricingError(error))
    }
  })

  return (
    <form noValidate onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
      {formError ? (
        <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {formError}
        </p>
      ) : null}
      <div className="flex flex-col gap-1.5 sm:max-w-xs">
        <label htmlFor="slot-length" className="text-sm font-medium">
          Slot length
        </label>
        <p id="slot-length-help" className="text-sm text-muted-foreground">
          Members book in blocks of this length.
        </p>
        <select
          id="slot-length"
          aria-describedby="slot-length-help"
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
          {...form.register('slotMinutes')}
        >
          {SLOT_LENGTHS.map((n) => (
            <option key={n} value={String(n)}>
              {n} minutes
            </option>
          ))}
        </select>
      </div>
      <p id="hours-help" className="text-sm text-muted-foreground">
        Times are in the club’s time zone ({timeZone}). For midnight, use 12:00 AM as the closing
        time.
      </p>
      <fieldset
        aria-describedby="hours-help"
        className="flex flex-col divide-y divide-border rounded-panel border border-border"
      >
        <legend className="sr-only">Opening hours by day</legend>
        {WEEKDAYS.map((weekday, index) => {
          const name = weekdayName(weekday)
          const day = values.days.at(index)
          const dayErrors = errors.days?.at?.(index)
          const open = day?.open ?? false
          const slots =
            open && day
              ? generateSlots({
                  date: today,
                  openTime: day.openTime,
                  closeTime: toDbEndTime(day.closeTime),
                  slotMinutes: Number(values.slotMinutes),
                  timeZone,
                }).length
              : 0
          const errorId = `hours-${String(weekday)}-error`
          const message = dayErrors?.closeTime?.message ?? dayErrors?.openTime?.message
          return (
            <div
              key={weekday}
              className="grid gap-2 px-3 py-3 sm:grid-cols-[9rem_1fr_1fr_6rem] sm:items-center"
            >
              <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-5 accent-primary"
                  aria-label={`Open on ${name}`}
                  {...form.register(dayField(index, 'open'))}
                />
                <span aria-hidden="true">{name}</span>
              </label>
              <input
                type="time"
                step={900}
                aria-label={`${name} opening time`}
                disabled={!open}
                aria-invalid={dayErrors?.openTime ? true : undefined}
                aria-describedby={message ? errorId : undefined}
                className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base disabled:opacity-50"
                {...form.register(dayField(index, 'openTime'))}
              />
              <input
                type="time"
                step={900}
                aria-label={`${name} closing time`}
                disabled={!open}
                aria-invalid={dayErrors?.closeTime ? true : undefined}
                aria-describedby={message ? errorId : undefined}
                className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base disabled:opacity-50"
                {...form.register(dayField(index, 'closeTime'))}
              />
              <span className="text-sm text-muted-foreground">
                {open ? `${String(slots)} slot${slots === 1 ? '' : 's'}` : 'Closed'}
              </span>
              {message ? (
                <p id={errorId} className="text-sm text-danger sm:col-span-4">
                  {name}: {message}
                </p>
              ) : null}
            </div>
          )
        })}
      </fieldset>
      <div className="flex justify-end gap-2">
        {isDirty ? (
          <Button
            variant="ghost"
            onClick={() => {
              form.reset()
              setFormError(null)
            }}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={!isDirty || isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save hours'}
        </Button>
      </div>
      <UnsavedChangesGuard when={isDirty && !isSubmitting} />
    </form>
  )
}
