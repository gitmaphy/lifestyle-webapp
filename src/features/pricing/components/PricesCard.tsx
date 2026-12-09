import { AlertTriangle, Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import type { Facility, Resource } from '@/features/facilities/api'
import { formatMoney } from '@/lib/money'
import { timeToMinutes } from '@/lib/slots'
import { describePricingError, type PriceRule } from '../api'
import { findPriceGaps } from '../coverage'
import { audienceLabel, formatMinutes, formatWeekdays, weekdayName } from '../format'
import { useDeletePriceRule, useHours, usePriceRules } from '../hooks'
import { closingMinutes } from '../schemas'
import { PricePanel } from './PricePanel'

type Dialog =
  | { kind: 'none' }
  | { kind: 'add' }
  | { kind: 'edit'; rule: PriceRule }
  | { kind: 'delete'; rule: PriceRule }

const timeRange = (rule: PriceRule) =>
  `${formatMinutes(timeToMinutes(rule.startTime) ?? 0)} → ${formatMinutes(closingMinutes(rule.endTime) ?? 0)}`

/** Price list for a facility, with warnings for open times that have no price. */
export function PricesCard({
  facility,
  resources,
  noun,
  currency,
  canEdit,
}: {
  facility: Facility
  resources: Resource[]
  noun: string
  currency: string
  canEdit: boolean
}) {
  const rules = usePriceRules(facility.id)
  const hours = useHours(facility.id)
  const remove = useDeletePriceRule()
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' })
  const [dialogError, setDialogError] = useState<string | null>(null)
  const close = () => {
    setDialog({ kind: 'none' })
    setDialogError(null)
  }
  const resourceName = (id: string | null) =>
    id === null ? `All ${noun.toLowerCase()}s` : (resources.find((r) => r.id === id)?.name ?? noun)
  const gaps = rules.data && hours.data ? findPriceGaps(hours.data, rules.data) : []
  const addButton = canEdit ? (
    <Button
      size="sm"
      onClick={() => {
        setDialog({ kind: 'add' })
      }}
    >
      <Plus aria-hidden="true" />
      Add price
    </Button>
  ) : null

  return (
    <Card aria-labelledby="prices-title">
      <CardHeader
        titleId="prices-title"
        title="Prices"
        actions={rules.data && rules.data.length > 0 ? addButton : null}
      />
      {rules.isPending ? (
        <PageLoading label="Loading prices…" />
      ) : rules.isError ? (
        <PageError
          message="Couldn’t load prices."
          retryLabel="Try again"
          onRetry={() => void rules.refetch()}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {gaps.length > 0 ? (
            <div className="rounded-panel bg-warning-soft px-4 py-3 text-sm">
              <h3 className="flex items-center gap-2 font-medium text-warning">
                <AlertTriangle aria-hidden="true" className="size-4" />
                Some open times have no price, so they can’t be booked
              </h3>
              <ul className="mt-2 list-disc pl-6">
                {gaps.slice(0, 6).map((g) => (
                  <li key={`${g.audience}-${String(g.weekday)}-${String(g.from)}`}>
                    {audienceLabel(g.audience)}: {weekdayName(g.weekday)}, {formatMinutes(g.from)} →{' '}
                    {formatMinutes(g.to)}
                  </li>
                ))}
                {gaps.length > 6 ? <li>and {gaps.length - 6} more</li> : null}
              </ul>
            </div>
          ) : null}
          {rules.data.length === 0 ? (
            <EmptyState
              icon={<Tags />}
              title="No prices yet"
              description={
                canEdit
                  ? 'Add a price for members and one for non-members. Times without a price can’t be booked.'
                  : 'An owner or admin can add prices here.'
              }
              action={addButton}
            />
          ) : (
            <DataTable
              caption={`Prices in ${facility.name}`}
              rows={rules.data}
              rowKey={(r) => r.id}
              emptyTitle="No prices match"
              emptyDescription="Try another search."
              columns={[
                {
                  id: 'who',
                  header: 'Who',
                  sortValue: (r) => audienceLabel(r.audience),
                  cell: (r) => audienceLabel(r.audience),
                },
                {
                  id: 'days',
                  header: 'Days',
                  sortValue: (r) => r.weekdays[0] ?? 0,
                  cell: (r) => formatWeekdays(r.weekdays),
                },
                { id: 'time', header: 'Time', sortValue: (r) => r.startTime, cell: timeRange },
                {
                  id: 'where',
                  header: noun,
                  sortValue: (r) => resourceName(r.resourceId),
                  cell: (r) => resourceName(r.resourceId),
                },
                {
                  id: 'name',
                  header: 'Name',
                  cell: (r) => r.label ?? <span className="text-muted-foreground">—</span>,
                },
                {
                  id: 'price',
                  header: 'Per hour',
                  align: 'right',
                  sortValue: (r) => r.pricePerHour,
                  cell: (r) => formatMoney(r.pricePerHour, currency),
                },
              ]}
              {...(canEdit
                ? {
                    rowActions: (r: PriceRule) => {
                      const what = `${audienceLabel(r.audience)} price, ${formatWeekdays(r.weekdays)} ${timeRange(r)}`
                      return (
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${what}`}
                            onClick={() => {
                              setDialog({ kind: 'edit', rule: r })
                            }}
                          >
                            <Pencil aria-hidden="true" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${what}`}
                            onClick={() => {
                              setDialog({ kind: 'delete', rule: r })
                            }}
                          >
                            <Trash2 aria-hidden="true" />
                            Delete
                          </Button>
                        </div>
                      )
                    },
                  }
                : {})}
            />
          )}
        </div>
      )}
      {dialog.kind === 'add' || dialog.kind === 'edit' ? (
        <PricePanel
          facility={facility}
          resources={resources.filter((r) => r.active)}
          noun={noun}
          currency={currency}
          {...(dialog.kind === 'edit' ? { rule: dialog.rule } : {})}
          onClose={close}
        />
      ) : null}
      <ConfirmDialog
        open={dialog.kind === 'delete'}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title="Delete this price?"
        description={
          dialog.kind === 'delete'
            ? `${audienceLabel(dialog.rule.audience)}, ${formatWeekdays(dialog.rule.weekdays)}, ${timeRange(dialog.rule)}. Times left without a price can’t be booked. Existing bookings keep the price they were booked at.`
            : ''
        }
        confirmLabel="Delete price"
        pendingLabel="Deleting…"
        tone="danger"
        pending={remove.isPending}
        error={dialogError}
        onConfirm={() => {
          if (dialog.kind !== 'delete') return
          setDialogError(null)
          remove.mutate(dialog.rule.id, {
            onSuccess: () => {
              toast.success('Price deleted')
              close()
            },
            onError: (error) => {
              setDialogError(describePricingError(error))
            },
          })
        }}
      />
    </Card>
  )
}
