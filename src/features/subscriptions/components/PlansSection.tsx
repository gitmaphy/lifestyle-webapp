import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Panel, SettingsSection } from '@/components/ui/settings'
import { SidePanel } from '@/components/ui/side-panel'
import { formatMoney } from '@/lib/money'
import { selectClass, checkboxRowClass } from '@/features/backups/components/styles'
import { BILLING_CYCLES, billingErrorMessage, type PlatformPlan } from '../api'
import { cycleLabel, cycleShort } from '../format'
import { useUpsertPlan } from '../hooks'

const planSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: 'Enter a name.' })
    .max(60, { error: 'Up to 60 characters.' }),
  description: z.string().trim().max(200, { error: 'Up to 200 characters.' }),
  price: z.coerce
    .number({ error: 'Enter a price.' })
    .min(0, { error: 'The price can’t be negative.' })
    .max(9_999_999, { error: 'Enter a smaller price.' })
    .refine((v) => Math.round(v * 100) === v * 100, { error: 'Use at most 2 decimals.' }),
  currency: z.string().regex(/^[A-Z]{3}$/, { error: 'Use a 3-letter code, like PHP.' }),
  billingCycle: z.enum(['monthly', 'quarterly', 'annual']),
  active: z.boolean(),
})

function PlanPanel({
  plan,
  open,
  onOpenChange,
}: {
  plan: PlatformPlan | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const id = useId().replace(/:/g, '')
  const upsert = useUpsertPlan()
  const form = useForm({
    resolver: zodResolver(planSchema),
    defaultValues: {
      name: plan?.name ?? '',
      description: plan?.description ?? '',
      price: plan?.price ?? 0,
      currency: plan?.currency ?? 'PHP',
      billingCycle: plan?.billingCycle ?? 'monthly',
      active: plan?.active ?? true,
    },
  })
  const { errors } = form.formState
  const formId = `${id}-plan-form`

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={plan ? `Edit ${plan.name}` : 'New plan'}
      description="What a company pays to use the platform. Changing a price applies to the next payment you record."
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => {
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={upsert.isPending}>
            {upsert.isPending ? 'Saving…' : plan ? 'Save plan' : 'Create plan'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-4"
        onSubmit={(e) =>
          void form.handleSubmit((v) => {
            upsert.mutate(
              { id: plan?.id ?? null, ...v, description: v.description || null },
              {
                onSuccess: () => {
                  toast.success(plan ? 'Plan saved' : 'Plan created')
                  onOpenChange(false)
                },
                onError: (error) => {
                  const message = billingErrorMessage(error, 'Couldn’t save the plan. Try again.')
                  form.setError('name', { message })
                },
              },
            )
          })(e)
        }
      >
        <FormField label="Name" error={errors.name?.message} {...form.register('name')} />
        <FormField
          label="Description"
          hint="Optional. For example, what’s included."
          error={errors.description?.message}
          {...form.register('description')}
        />
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="Price"
            inputMode="decimal"
            error={errors.price?.message}
            {...form.register('price')}
          />
          <FormField
            label="Currency"
            maxLength={3}
            error={errors.currency?.message}
            {...form.register('currency')}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-cycle`} className="text-sm font-medium">
            Billed
          </label>
          <select id={`${id}-cycle`} className={selectClass} {...form.register('billingCycle')}>
            {BILLING_CYCLES.map((c) => (
              <option key={c} value={c}>
                {cycleLabel(c)}
              </option>
            ))}
          </select>
        </div>
        <label className={checkboxRowClass}>
          <input type="checkbox" className="size-4 accent-primary" {...form.register('active')} />
          Available for companies
        </label>
      </form>
    </SidePanel>
  )
}

export function PlansSection({ plans }: { plans: PlatformPlan[] }) {
  const [panel, setPanel] = useState<{ plan: PlatformPlan | null; key: number } | null>(null)
  return (
    <SettingsSection
      title="Plans"
      description="What companies pay to use the platform. Pick a plan for each company below."
    >
      <Panel>
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="text-sm text-muted-foreground">
            {plans.length === 0 ? 'No plans yet.' : `${String(plans.length)} plans`}
          </p>
          <Button
            size="sm"
            onClick={() => {
              setPanel({ plan: null, key: Date.now() })
            }}
          >
            <Plus aria-hidden="true" />
            New plan
          </Button>
        </div>
        {plans.length > 0 ? (
          <ul className="divide-y divide-border border-t border-border">
            {plans.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {p.name}
                    {p.active ? null : (
                      <span className="ml-2 rounded-full bg-surface-muted px-2 py-0.5 text-xs text-muted-foreground">
                        Not available
                      </span>
                    )}
                  </p>
                  {p.description ? (
                    <p className="text-sm text-muted-foreground">{p.description}</p>
                  ) : null}
                </div>
                <p className="text-sm tabular-nums">
                  <span className="font-semibold">{formatMoney(p.price, p.currency)}</span>{' '}
                  <span className="text-muted-foreground">{cycleShort(p.billingCycle)}</span>
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Edit ${p.name}`}
                  onClick={() => {
                    setPanel({ plan: p, key: Date.now() })
                  }}
                >
                  <Pencil aria-hidden="true" />
                  Edit
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </Panel>
      {panel ? (
        <PlanPanel
          key={panel.key}
          plan={panel.plan}
          open
          onOpenChange={(open) => {
            if (!open) setPanel(null)
          }}
        />
      ) : null}
    </SettingsSection>
  )
}
