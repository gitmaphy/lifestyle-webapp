import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { Panel, PanelFooter, PanelRow, SettingsSection } from '@/components/ui/settings'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import { describeSettingsError, type OrgSettings } from '../api'
import { useUpdateBookingRules } from '../hooks'
import { bookingRulesSchema } from '../schemas'
import { RowInput } from './field-input'

type RulesInput = z.input<typeof bookingRulesSchema>
type RulesOutput = z.output<typeof bookingRulesSchema>

export function BookingRulesPanel({
  orgId,
  settings,
  canEdit,
}: {
  orgId: string
  settings: OrgSettings
  canEdit: boolean
}) {
  const ids = useId().replace(/:/g, '')
  const save = useUpdateBookingRules(orgId)
  // See BrandingPanel: conflict token from when the form loaded, renewed by our own saves.
  const loadedVersion = useRef(settings.version)
  const [formError, setFormError] = useState<string | null>(null)
  const defaults: RulesOutput = {
    advanceDays: settings.advanceDays,
    cancelCutoffHours: settings.cancelCutoffHours,
    maxHoursPerDay: settings.maxHoursPerDay,
    multiDayEnabled: settings.multiDayEnabled,
    pendingHoldMinutes: settings.pendingHoldMinutes,
  }
  const form = useForm<RulesInput, unknown, RulesOutput>({
    resolver: zodResolver(bookingRulesSchema),
    defaultValues: defaults,
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      loadedVersion.current = await save.mutateAsync({
        ...values,
        expectedVersion: loadedVersion.current,
      })
      form.reset(values)
      toast.success('Changes saved')
    } catch (error) {
      setFormError(describeSettingsError(error))
    }
  })

  const number = (
    name: Exclude<keyof RulesInput, 'multiDayEnabled'>,
    suffix: string,
    error: string | undefined,
  ) => (
    <div className="flex w-full items-start gap-2">
      <RowInput
        id={`${ids}-${name}`}
        type="number"
        inputMode="numeric"
        readOnly={!canEdit}
        className="max-w-32 tabular-nums"
        error={error}
        {...form.register(name)}
      />
      <span className="mt-3 text-sm text-muted-foreground">{suffix}</span>
    </div>
  )

  return (
    <SettingsSection
      title="Booking rules"
      description="Apply to every court and session your members book."
    >
      <Panel as="form" onSubmit={(event) => void onSubmit(event)}>
        {formError ? (
          <p role="alert" className="bg-danger-soft px-4 py-3 text-sm text-danger sm:px-6">
            {formError}
          </p>
        ) : null}
        <PanelRow
          label="Booking window"
          help="How far ahead members can book."
          controlId={`${ids}-advanceDays`}
        >
          {number('advanceDays', 'days ahead', errors.advanceDays?.message)}
        </PanelRow>
        <PanelRow
          label="Cancellation cut-off"
          help="Members can cancel up to this long before the start. Use 0 to allow until the start."
          controlId={`${ids}-cancelCutoffHours`}
        >
          {number('cancelCutoffHours', 'hours before', errors.cancelCutoffHours?.message)}
        </PanelRow>
        <PanelRow
          label="Daily limit per member"
          help="The most court time one member can book on a single day."
          controlId={`${ids}-maxHoursPerDay`}
        >
          {number('maxHoursPerDay', 'hours a day', errors.maxHoursPerDay?.message)}
        </PanelRow>
        <PanelRow
          label="Unpaid booking hold"
          help="How long a booking waiting for payment keeps its slot."
          controlId={`${ids}-pendingHoldMinutes`}
        >
          {number('pendingHoldMinutes', 'minutes', errors.pendingHoldMinutes?.message)}
        </PanelRow>
        <PanelRow
          label="Multi-day booking"
          help="Let members book several dates in one reservation."
          controlId={`${ids}-multiDay`}
        >
          <div className="flex min-h-11 items-center gap-3 text-sm">
            <input
              id={`${ids}-multiDay`}
              type="checkbox"
              role="switch"
              disabled={!canEdit}
              aria-describedby={`${ids}-multiDay-help`}
              className="size-5 accent-primary"
              {...form.register('multiDayEnabled')}
            />
          </div>
        </PanelRow>
        {canEdit ? (
          <PanelFooter
            dirty={isDirty}
            saving={isSubmitting}
            onCancel={() => {
              form.reset()
              setFormError(null)
            }}
          />
        ) : null}
      </Panel>
      <UnsavedChangesGuard when={isDirty && !isSubmitting} />
    </SettingsSection>
  )
}
