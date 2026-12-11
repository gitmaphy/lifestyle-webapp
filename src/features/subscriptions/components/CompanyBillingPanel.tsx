import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { formatMoney } from '@/lib/money'
import { selectClass } from '@/features/backups/components/styles'
import { PAYMENT_METHODS, billingErrorMessage, type BillingRow, type PlatformPlan } from '../api'
import { cycleShort, formatDay, methodLabel } from '../format'
import { nextPeriod } from '../period'
import { usePayments, useRecordPayment, useSetCompanyPlan } from '../hooks'
import { DueBadge } from './DueBadge'

const paymentSchema = z.object({
  method: z.enum(['bank_transfer', 'cash', 'e_wallet', 'card', 'other']),
  reference: z.string().trim().max(80, { error: 'Up to 80 characters.' }),
  paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Enter the payment date.' }),
})

function PlanPicker({ row, plans }: { row: BillingRow; plans: PlatformPlan[] }) {
  const id = useId().replace(/:/g, '')
  const setPlan = useSetCompanyPlan()
  const [value, setValue] = useState(row.planId ?? '')
  const choices = plans.filter((p) => p.active || p.id === row.planId)
  return (
    <section aria-labelledby={`${id}-plan`} className="flex flex-col gap-2">
      <h3 id={`${id}-plan`} className="font-medium">
        Plan
      </h3>
      <label htmlFor={`${id}-plan-select`} className="sr-only">
        Plan for {row.name}
      </label>
      <div className="flex gap-2">
        <select
          id={`${id}-plan-select`}
          className={selectClass}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
          }}
        >
          <option value="">No plan</option>
          {choices.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {formatMoney(p.price, p.currency)} {cycleShort(p.billingCycle)}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          disabled={setPlan.isPending || value === (row.planId ?? '')}
          onClick={() => {
            setPlan.mutate(
              { orgId: row.orgId, planId: value === '' ? null : value },
              {
                onSuccess: () => toast.success('Plan saved'),
                onError: (error) =>
                  toast.error(billingErrorMessage(error, 'Couldn’t save the plan. Try again.')),
              },
            )
          }}
        >
          {setPlan.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
      {plans.length === 0 ? (
        <p className="text-sm text-muted-foreground">Create a plan first, in Plans above.</p>
      ) : null}
    </section>
  )
}

function RecordPayment({ row, today }: { row: BillingRow; today: string }) {
  const id = useId().replace(/:/g, '')
  const record = useRecordPayment()
  const form = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: 'bank_transfer' as const, reference: '', paidOn: today },
  })
  const { errors } = form.formState
  const paidOn = form.watch('paidOn')
  const hasPlan = row.planId !== null && row.price !== null && row.currency !== null
  const period =
    hasPlan && row.billingCycle && /^\d{4}-\d{2}-\d{2}$/.test(paidOn)
      ? nextPeriod(row.paidUntil, paidOn, row.billingCycle)
      : null

  return (
    <section aria-labelledby={`${id}-pay`} className="flex flex-col gap-3">
      <h3 id={`${id}-pay`} className="font-medium">
        Record a payment
      </h3>
      {!hasPlan ? (
        <p className="text-sm text-muted-foreground">Choose a plan before recording a payment.</p>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) =>
            void form.handleSubmit((v) => {
              record.mutate(
                { orgId: row.orgId, ...v },
                {
                  onSuccess: (paidUntil) => {
                    toast.success(`Payment recorded. Paid until ${formatDay(paidUntil)}.`)
                    form.reset({ method: v.method, reference: '', paidOn: today })
                  },
                  onError: (error) => {
                    form.setError('paidOn', {
                      message: billingErrorMessage(
                        error,
                        'Couldn’t record the payment. Try again.',
                      ),
                    })
                  },
                },
              )
            })(e)
          }
        >
          <p className="rounded-control bg-surface-muted px-3 py-2 text-sm">
            Amount:{' '}
            <span className="font-semibold tabular-nums">
              {formatMoney(row.price ?? 0, row.currency ?? 'PHP')}
            </span>{' '}
            ({row.planName})
            {period ? (
              <>
                <br />
                Covers {format(period.from, 'MMM d, yyyy')} to {format(period.to, 'MMM d, yyyy')}
              </>
            ) : null}
          </p>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-method`} className="text-sm font-medium">
              Paid by
            </label>
            <select id={`${id}-method`} className={selectClass} {...form.register('method')}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {methodLabel(m)}
                </option>
              ))}
            </select>
          </div>
          <FormField
            label="Reference"
            hint="Optional. For example, the bank transfer number."
            error={errors.reference?.message}
            {...form.register('reference')}
          />
          <FormField
            label="Payment date"
            type="date"
            max={today}
            error={errors.paidOn?.message}
            {...form.register('paidOn')}
          />
          <div>
            <Button type="submit" disabled={record.isPending}>
              {record.isPending ? 'Recording…' : 'Record payment'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Payments can’t be edited or deleted. To fix a mistake, set Paid until in the company’s
            Edit panel; both changes stay in the audit log.
          </p>
        </form>
      )}
    </section>
  )
}

function PaymentHistory({ orgId }: { orgId: string }) {
  const id = useId().replace(/:/g, '')
  const payments = usePayments(orgId)
  return (
    <section aria-labelledby={`${id}-history`} className="flex flex-col gap-2">
      <h3 id={`${id}-history`} className="font-medium">
        Payments
      </h3>
      {payments.isPending ? (
        <Skeleton className="h-16" />
      ) : payments.isError ? (
        <ErrorState message="Couldn’t load the payments." onRetry={() => void payments.refetch()} />
      ) : payments.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-panel border border-border">
          {payments.data.map((p) => (
            <li key={p.id} className="flex flex-col gap-0.5 px-3 py-2 text-sm">
              <span className="flex justify-between gap-2">
                <span className="font-medium tabular-nums">
                  {formatMoney(p.amount, p.currency)}
                </span>
                <span className="text-muted-foreground">{formatDay(p.paidOn)}</span>
              </span>
              <span className="text-muted-foreground">
                {formatDay(p.periodFrom)} to {formatDay(p.periodTo)} · {methodLabel(p.method)}
                {p.reference ? ` · ${p.reference}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export function CompanyBillingPanel({
  row,
  plans,
  today,
  onOpenChange,
}: {
  row: BillingRow
  plans: PlatformPlan[]
  today: string
  onOpenChange: (open: boolean) => void
}) {
  return (
    <SidePanel open onOpenChange={onOpenChange} title={`Billing for ${row.name}`}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <DueBadge daysLeft={row.daysLeft} />
          <span className="text-muted-foreground">
            {row.paidUntil ? `Paid until ${formatDay(row.paidUntil)}` : 'Not paid yet'}
          </span>
        </div>
        <PlanPicker row={row} plans={plans} />
        <RecordPayment row={row} today={today} />
        <PaymentHistory orgId={row.orgId} />
      </div>
    </SidePanel>
  )
}
