import { zodResolver } from '@hookform/resolvers/zod'
import { format } from 'date-fns'
import { Pause, Play, Receipt } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import {
  Panel,
  PanelFooter,
  PanelRow,
  SettingsPage,
  SettingsSection,
} from '@/components/ui/settings'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { checkboxRowClass, inputClass } from '@/features/backups/components/styles'
import { CompanyStatusBadge } from '@/features/companies/components/CompanyStatusBadge'
import { useSetCompanyStatus } from '@/features/companies/hooks'
import type { BillingRow, BillingSettings, PlatformPlan } from '@/features/subscriptions/api'
import { CompanyBillingPanel } from '@/features/subscriptions/components/CompanyBillingPanel'
import { DueBadge } from '@/features/subscriptions/components/DueBadge'
import { PlansSection } from '@/features/subscriptions/components/PlansSection'
import { cycleShort, formatDay } from '@/features/subscriptions/format'
import {
  useBillingOverview,
  useBillingSettings,
  usePlans,
  useSaveBillingSettings,
} from '@/features/subscriptions/hooks'
import { usePageTitle } from '@/hooks/use-page-title'
import { formatMoney } from '@/lib/money'

const settingsSchema = z.object({
  autoSuspend: z.boolean(),
  graceDays: z.coerce
    .number({ error: 'Enter a number.' })
    .int({ error: 'Enter a whole number.' })
    .min(0, { error: '0 or more.' })
    .max(90, { error: '90 or fewer.' }),
})

function AutoSuspendSection({ settings }: { settings: BillingSettings }) {
  const id = useId().replace(/:/g, '')
  const save = useSaveBillingSettings()
  const form = useForm({ resolver: zodResolver(settingsSchema), defaultValues: settings })
  const { errors, isDirty } = form.formState
  return (
    <SettingsSection
      title="When a company doesn’t pay"
      description="Owners and admins are reminded in their console 7 days before, 1 day before, on the due day and the day after."
    >
      <Panel
        as="form"
        onSubmit={(e) =>
          void form.handleSubmit((v) => {
            save.mutate(v, {
              onSuccess: () => {
                form.reset(v)
                toast.success('Changes saved')
              },
              onError: () => toast.error('Couldn’t save. Try again.'),
            })
          })(e)
        }
      >
        <PanelRow
          label="Suspend automatically"
          help="Off: overdue companies are listed below for you to suspend. Suspending never deletes data."
        >
          <label className={checkboxRowClass}>
            <input
              type="checkbox"
              className="size-4 accent-primary"
              {...form.register('autoSuspend')}
            />
            Suspend overdue companies after the grace period
          </label>
        </PanelRow>
        <PanelRow
          label="Grace period"
          help="Days after the due date before automatic suspension."
          controlId={`${id}-grace`}
        >
          <div className="flex w-full flex-col gap-1.5">
            <input
              id={`${id}-grace`}
              inputMode="numeric"
              className={inputClass}
              aria-invalid={errors.graceDays ? true : undefined}
              aria-describedby={`${id}-grace-help${errors.graceDays ? ` ${id}-grace-error` : ''}`}
              {...form.register('graceDays')}
            />
            {errors.graceDays ? (
              <p id={`${id}-grace-error`} className="text-sm text-danger">
                {errors.graceDays.message}
              </p>
            ) : null}
          </div>
        </PanelRow>
        <PanelFooter
          dirty={isDirty}
          saving={save.isPending}
          onCancel={() => {
            form.reset()
          }}
        />
      </Panel>
    </SettingsSection>
  )
}

function CompaniesSection({
  rows,
  plans,
  today,
}: {
  rows: BillingRow[]
  plans: PlatformPlan[]
  today: string
}) {
  const [open, setOpen] = useState<string | null>(null)
  const [statusChange, setStatusChange] = useState<BillingRow | null>(null)
  const setStatus = useSetCompanyStatus()
  const current = rows.find((r) => r.orgId === open) ?? null
  const overdue = rows.filter((r) => r.status === 'active' && r.daysLeft !== null && r.daysLeft < 0)

  const columns: DataTableColumn<BillingRow>[] = [
    {
      id: 'name',
      header: 'Company',
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex flex-col gap-1">
          <span className="font-medium">{r.name}</span>
          <CompanyStatusBadge status={r.status} />
        </div>
      ),
    },
    {
      id: 'plan',
      header: 'Plan',
      sortValue: (r) => r.planName ?? '',
      cell: (r) =>
        r.planName && r.price !== null && r.currency && r.billingCycle ? (
          <span>
            {r.planName}
            <span className="block text-xs text-muted-foreground tabular-nums">
              {formatMoney(r.price, r.currency)} {cycleShort(r.billingCycle)}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">No plan</span>
        ),
    },
    {
      id: 'paidUntil',
      header: 'Paid until',
      sortValue: (r) => r.paidUntil ?? '9999',
      cell: (r) => (
        <div className="flex flex-col items-start gap-1">
          <span className="tabular-nums">{r.paidUntil ? formatDay(r.paidUntil) : 'Not set'}</span>
          <DueBadge daysLeft={r.daysLeft} />
        </div>
      ),
    },
  ]

  const suspending = statusChange?.status === 'active'

  return (
    <SettingsSection
      title="Companies"
      description="Each company’s plan and how far it has paid. Open Billing to change the plan or record a payment."
    >
      {overdue.length > 0 ? (
        <p
          role="status"
          className="mb-3 rounded-panel bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          {overdue.length === 1
            ? '1 company is overdue and still active.'
            : `${String(overdue.length)} companies are overdue and still active.`}
        </p>
      ) : null}
      <Panel>
        <DataTable
          caption="Company subscriptions"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.orgId}
          filterLabel="Search companies"
          emptyTitle="No companies yet"
          emptyDescription="Create a company on the Companies page first."
          rowActions={(r) => (
            <div className="flex flex-wrap justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Billing for ${r.name}`}
                onClick={() => {
                  setOpen(r.orgId)
                }}
              >
                <Receipt aria-hidden="true" />
                Billing
              </Button>
              {r.status === 'active' && r.daysLeft !== null && r.daysLeft < 0 ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Suspend ${r.name}`}
                  onClick={() => {
                    setStatusChange(r)
                  }}
                >
                  <Pause aria-hidden="true" />
                  Suspend
                </Button>
              ) : null}
              {r.status === 'suspended' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Reactivate ${r.name}`}
                  onClick={() => {
                    setStatusChange(r)
                  }}
                >
                  <Play aria-hidden="true" />
                  Reactivate
                </Button>
              ) : null}
            </div>
          )}
        />
      </Panel>
      {current ? (
        <CompanyBillingPanel
          row={current}
          plans={plans}
          today={today}
          onOpenChange={(next) => {
            if (!next) setOpen(null)
          }}
        />
      ) : null}
      <ConfirmDialog
        open={statusChange !== null}
        onOpenChange={(next) => {
          if (!next) setStatusChange(null)
        }}
        title={
          suspending ? `Suspend ${statusChange.name}?` : `Reactivate ${statusChange?.name ?? ''}?`
        }
        description={
          suspending
            ? 'Its members and staff see “temporarily unavailable” until you reactivate it. Nothing is deleted.'
            : 'Members and staff can use the club again, with everything as it was.'
        }
        confirmLabel={suspending ? 'Suspend company' : 'Reactivate company'}
        cancelLabel={suspending ? 'Keep active' : 'Keep suspended'}
        tone={suspending ? 'danger' : 'default'}
        pending={setStatus.isPending}
        onConfirm={() => {
          if (!statusChange) return
          setStatus.mutate(
            { id: statusChange.orgId, status: suspending ? 'suspended' : 'active' },
            {
              onSuccess: () => {
                toast.success(suspending ? 'Company suspended' : 'Company reactivated')
                setStatusChange(null)
              },
              onError: () => toast.error('Couldn’t change the status. Try again.'),
            },
          )
        }}
      />
    </SettingsSection>
  )
}

/** Super admin → Subscriptions (session 027, ADR-030). */
export function SubscriptionsPage() {
  usePageTitle('Subscriptions')
  const plans = usePlans()
  const overview = useBillingOverview()
  const settings = useBillingSettings()
  const today = format(new Date(), 'yyyy-MM-dd')

  return (
    <SettingsPage
      title="Subscriptions"
      subtitle="Platform plans, what each company has paid, and what happens when a company is overdue."
    >
      {plans.isPending || overview.isPending || settings.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : plans.isError || overview.isError || settings.isError ? (
        <ErrorState
          message="Couldn’t load subscriptions."
          onRetry={() => {
            void plans.refetch()
            void overview.refetch()
            void settings.refetch()
          }}
        />
      ) : (
        <>
          <CompaniesSection rows={overview.data} plans={plans.data} today={today} />
          <PlansSection plans={plans.data} />
          <AutoSuspendSection settings={settings.data} />
        </>
      )}
    </SettingsPage>
  )
}
