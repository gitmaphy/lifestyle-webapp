import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { FormField } from '@/components/ui/form-field'
import { clubTimeToDate, clubToday } from '@/lib/zoned-time'
import { describeFacilityError, type Resource } from '../api'
import { useAddBlock } from '../hooks'
import { blockSchema } from '../schemas'
import { PanelForm } from './PanelForm'

type Values = z.input<typeof blockSchema>

/**
 * Block a court for maintenance or an event. Times are in the club's time zone; the database
 * refuses a block that overlaps another one on the same court.
 */
export function BlockPanel({
  orgId,
  timeZone,
  resources,
  noun,
  initialResourceId,
  onClose,
}: {
  orgId: string
  timeZone: string
  resources: Resource[]
  noun: string
  initialResourceId?: string
  onClose: () => void
}) {
  const add = useAddBlock(orgId)
  const today = clubToday(timeZone)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values, unknown, z.output<typeof blockSchema>>({
    resolver: zodResolver(blockSchema),
    defaultValues: {
      resourceId: initialResourceId ?? resources[0]?.id ?? '',
      date: today,
      startTime: '08:00',
      endDate: today,
      endTime: '12:00',
      reason: '',
    },
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    const start = clubTimeToDate(values.date, values.startTime, timeZone)
    const end = clubTimeToDate(values.endDate, values.endTime, timeZone)
    if (!start || !end) {
      setFormError('Enter a valid start and end.')
      return
    }
    if (end <= start) {
      form.setError(
        'endTime',
        { message: 'The end must be after the start.' },
        { shouldFocus: true },
      )
      return
    }
    if (end <= new Date()) {
      form.setError('endTime', { message: 'This time has already passed.' }, { shouldFocus: true })
      return
    }
    try {
      await add.mutateAsync({ resourceId: values.resourceId, start, end, reason: values.reason })
      toast.success('Block added')
      form.reset(values)
      onClose()
    } catch (error) {
      setFormError(describeFacilityError(error))
    }
  })

  return (
    <PanelForm
      formId="block-form"
      title="Block time"
      description={`Members can’t book a blocked ${noun.toLowerCase()}. Times are in the club’s time zone (${timeZone}).`}
      submitLabel="Add block"
      pendingLabel="Adding…"
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      formError={formError}
      onSubmit={(event) => void onSubmit(event)}
      onClose={onClose}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="block-resource" className="text-sm font-medium">
          {noun}
        </label>
        <select
          id="block-resource"
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
          {...form.register('resourceId')}
        >
          {resources.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Start date"
          type="date"
          min={today}
          error={errors.date?.message}
          {...form.register('date')}
        />
        <FormField
          label="Start time"
          type="time"
          step={900}
          error={errors.startTime?.message}
          {...form.register('startTime')}
        />
        <FormField
          label="End date"
          type="date"
          min={today}
          error={errors.endDate?.message}
          {...form.register('endDate')}
        />
        <FormField
          label="End time"
          type="time"
          step={900}
          error={errors.endTime?.message}
          {...form.register('endTime')}
        />
      </div>
      <FormField
        label="Reason"
        hint="Only staff see this. Members just see the time as unavailable."
        autoComplete="off"
        error={errors.reason?.message}
        {...form.register('reason')}
      />
    </PanelForm>
  )
}
