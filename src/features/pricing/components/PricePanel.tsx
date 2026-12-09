import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { FormField } from '@/components/ui/form-field'
import type { Facility, Resource } from '@/features/facilities/api'
import { PanelForm } from '@/features/facilities/components/PanelForm'
import { describePricingError, WEEKDAYS, type PriceRule, type Weekday } from '../api'
import { weekdayName } from '../format'
import { useSavePriceRule } from '../hooks'
import { priceRuleSchema, toDbEndTime, toInputEndTime } from '../schemas'

type Values = z.input<typeof priceRuleSchema>

/** Add or edit one price (who, which days, which times, which courts, price per hour). */
export function PricePanel({
  facility,
  resources,
  noun,
  currency,
  rule,
  onClose,
}: {
  facility: Facility
  resources: Resource[]
  noun: string
  currency: string
  rule?: PriceRule
  onClose: () => void
}) {
  const save = useSavePriceRule(facility)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<Values, unknown, z.output<typeof priceRuleSchema>>({
    resolver: zodResolver(priceRuleSchema),
    defaultValues: {
      weekdays: (rule?.weekdays ?? [...WEEKDAYS]).map(String),
      startTime: rule?.startTime ?? '06:00',
      endTime: rule ? toInputEndTime(rule.endTime) : '17:00',
      resourceId: rule?.resourceId ?? '',
      audience: rule?.audience ?? 'member',
      price: rule ? rule.pricePerHour.toFixed(2) : '',
      label: rule?.label ?? '',
    },
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      await save.mutateAsync({
        ...(rule ? { id: rule.id } : {}),
        input: {
          weekdays: values.weekdays.filter((d): d is Weekday => d >= 1 && d <= 7),
          startTime: values.startTime,
          endTime: toDbEndTime(values.endTime),
          resourceId: values.resourceId || null,
          audience: values.audience,
          pricePerHour: Number(values.price),
          label: values.label || null,
        },
      })
      toast.success(rule ? 'Price saved' : 'Price added')
      form.reset(form.getValues())
      onClose()
    } catch (error) {
      setFormError(describePricingError(error))
    }
  })

  return (
    <PanelForm
      formId="price-form"
      title={rule ? 'Edit price' : 'Add a price'}
      description={`Price per hour in ${currency}. Bookings are charged minute by minute at the price for each time.`}
      submitLabel={rule ? 'Save price' : 'Add price'}
      pendingLabel="Saving…"
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      formError={formError}
      onSubmit={(event) => void onSubmit(event)}
      onClose={onClose}
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="price-audience" className="text-sm font-medium">
          Who pays this price
        </label>
        <select
          id="price-audience"
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
          {...form.register('audience')}
        >
          <option value="member">Members</option>
          <option value="non_member">Non-members and guests</option>
        </select>
      </div>
      <fieldset
        className="flex flex-col gap-2"
        aria-describedby={errors.weekdays ? 'price-days-error' : undefined}
      >
        <legend className="text-sm font-medium">Days</legend>
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4">
          {WEEKDAYS.map((weekday) => (
            <label key={weekday} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                value={String(weekday)}
                className="size-5 accent-primary"
                {...form.register('weekdays')}
              />
              {weekdayName(weekday)}
            </label>
          ))}
        </div>
        {errors.weekdays ? (
          <p id="price-days-error" className="text-sm text-danger">
            {errors.weekdays.message}
          </p>
        ) : null}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="From"
          type="time"
          step={900}
          error={errors.startTime?.message}
          {...form.register('startTime')}
        />
        <FormField
          label="Until"
          type="time"
          step={900}
          hint="12:00 AM means midnight."
          error={errors.endTime?.message}
          {...form.register('endTime')}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="price-resource" className="text-sm font-medium">
          {noun}
        </label>
        <p id="price-resource-help" className="text-sm text-muted-foreground">
          A price for one {noun.toLowerCase()} replaces the price for all of them at those times.
        </p>
        <select
          id="price-resource"
          aria-describedby="price-resource-help"
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
          {...form.register('resourceId')}
        >
          <option value="">All {noun.toLowerCase()}s</option>
          {resources.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>
      <FormField
        label={`Price per hour (${currency})`}
        inputMode="decimal"
        autoComplete="off"
        error={errors.price?.message}
        {...form.register('price')}
      />
      <FormField
        label="Name (optional)"
        hint="For example “Peak” or “Off-peak”."
        autoComplete="off"
        error={errors.label?.message}
        {...form.register('label')}
      />
    </PanelForm>
  )
}
