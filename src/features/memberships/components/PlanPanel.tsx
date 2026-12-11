import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { FormField } from '@/components/ui/form-field'
import { PanelForm } from '@/features/facilities/components/PanelForm'
import { describeMembershipError, type Plan } from '../api'
import { kindLabel } from '../format'
import { useSavePlan } from '../hooks'
import { planSchema, type PlanFormValues } from '../schemas'

type SportField = 'included' | 'freeHours'
/** Typed field path for one sport row ("sports.0.included"). */
function sportPath<K extends SportField>(i: number, key: K) {
  return `sports.${String(i)}.${key}` as `sports.${number}.${K}`
}

const KINDS = ['monthly', 'annual', 'day_pass', 'punch_card'] as const

/** Add or edit a membership plan: type, price, sports covered with free court hours. */
export function PlanPanel({
  orgId,
  currency,
  sports,
  plan,
  onClose,
}: {
  orgId: string
  currency: string
  /** Enabled sports: key + display name. */
  sports: { key: string; name: string }[]
  plan?: Plan
  onClose: () => void
}) {
  const save = useSavePlan(orgId)
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<PlanFormValues, unknown, z.output<typeof planSchema>>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      name: plan?.name ?? '',
      kind: plan?.kind ?? 'monthly',
      price: plan ? plan.price.toFixed(2) : '',
      visits: plan?.visits ? String(plan.visits) : '10',
      validDays: plan?.validDays ? String(plan.validDays) : '90',
      description: plan?.description ?? '',
      sports: sports.map((s) => {
        const f = plan?.features.find((x) => x.facilityType === s.key)
        return {
          facilityType: s.key,
          included: plan ? f !== undefined : sports.length === 1,
          freeHours: f ? String(f.freeHours) : '0',
        }
      }),
    },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const kind = useWatch({ control: form.control, name: 'kind' })
  const chosen = useWatch({ control: form.control, name: 'sports' })
  const sportError = (i: number): string | undefined => {
    const list: unknown = errors.sports
    if (!Array.isArray(list)) return undefined
    const entry: unknown = list.at(i)
    if (typeof entry !== 'object' || entry === null) return undefined
    const hours: unknown = Reflect.get(entry, 'freeHours')
    if (typeof hours !== 'object' || hours === null) return undefined
    const message: unknown = Reflect.get(hours, 'message')
    return typeof message === 'string' ? message : undefined
  }

  const onSubmit = form.handleSubmit(async (v) => {
    setFormError(null)
    try {
      await save.mutateAsync({
        ...(plan ? { id: plan.id } : {}),
        input: {
          name: v.name,
          kind: v.kind,
          price: Number(v.price),
          visits: v.kind === 'punch_card' ? Number(v.visits) : null,
          validDays: v.kind === 'punch_card' ? Number(v.validDays) : null,
          description: v.description || null,
          features: v.sports
            .filter((s) => s.included)
            .map((s) => ({ facilityType: s.facilityType, freeHours: Number(s.freeHours || '0') })),
        },
      })
      toast.success(plan ? 'Plan saved' : 'Plan added')
      form.reset(form.getValues())
      onClose()
    } catch (error) {
      setFormError(describeMembershipError(error))
    }
  })

  return (
    <PanelForm
      formId="plan-form"
      title={plan ? 'Edit plan' : 'Add a plan'}
      description={`Price in ${currency}. Changing a price doesn’t change memberships already sold.`}
      submitLabel={plan ? 'Save plan' : 'Add plan'}
      pendingLabel="Saving…"
      isDirty={isDirty}
      isSubmitting={isSubmitting}
      formError={formError}
      onSubmit={(event) => void onSubmit(event)}
      onClose={onClose}
    >
      <FormField
        label="Name"
        maxLength={80}
        error={errors.name?.message}
        {...form.register('name')}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="plan-kind" className="text-sm font-medium">
          Type
        </label>
        <p id="plan-kind-help" className="text-sm text-muted-foreground">
          {plan
            ? 'A plan’s type can’t change. Add a new plan instead.'
            : 'How long a membership lasts.'}
        </p>
        <select
          id="plan-kind"
          aria-describedby="plan-kind-help"
          disabled={plan !== undefined}
          className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base disabled:opacity-70"
          {...form.register('kind')}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {kindLabel(k)}
            </option>
          ))}
        </select>
      </div>
      <FormField
        label={`Price (${currency})`}
        inputMode="decimal"
        autoComplete="off"
        error={errors.price?.message}
        {...form.register('price')}
      />
      {kind === 'punch_card' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Visits"
            inputMode="numeric"
            error={errors.visits?.message}
            {...form.register('visits')}
          />
          <FormField
            label="Days to use them"
            inputMode="numeric"
            hint="Counted from the start date."
            error={errors.validDays?.message}
            {...form.register('validDays')}
          />
        </div>
      ) : null}
      <fieldset
        className="flex flex-col gap-3"
        aria-describedby={
          errors.sports?.root || errors.sports?.message ? 'plan-sports-error' : 'plan-sports-help'
        }
      >
        <legend className="text-sm font-medium">Sports included</legend>
        <p id="plan-sports-help" className="-mt-2 text-sm text-muted-foreground">
          Free court hours each month for each sport. Enter 0 for none.
        </p>
        {sports.map((s, i) => (
          <div key={s.key} className="grid items-start gap-2 sm:grid-cols-[1fr_12rem]">
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-5 accent-primary"
                {...form.register(sportPath(i, 'included'))}
              />
              {s.name}
            </label>
            {chosen.at(i)?.included ? (
              <FormField
                label={`Free ${s.name} hours a month`}
                inputMode="decimal"
                error={sportError(i)}
                {...form.register(sportPath(i, 'freeHours'))}
              />
            ) : null}
          </div>
        ))}
        {errors.sports?.root?.message || errors.sports?.message ? (
          <p id="plan-sports-error" className="text-sm text-danger">
            {errors.sports.root?.message ?? errors.sports.message}
          </p>
        ) : null}
      </fieldset>
      <FormField
        label="Description (optional)"
        hint="Shown to members later. Up to 300 characters."
        maxLength={300}
        error={errors.description?.message}
        {...form.register('description')}
      />
    </PanelForm>
  )
}
