import { format, parseISO, subDays } from 'date-fns'
import { Download, Printer } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import type { CourtRow, MembershipRow } from '@/features/reports/api'
import { downloadCsv, toCsv } from '@/features/reports/csv'
import { useCourtReport, useMembershipReport, useRevenueReport } from '@/features/reports/hooks'
import { byCategory, utilisationPercent } from '@/features/reports/summary'
import { formatMoney } from '@/lib/money'
import { clubToday } from '@/lib/zoned-time'

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** Reports for owners and admins: court use, money taken, memberships. Range lives in the URL. */
export function ReportsPage() {
  const org = useCurrentOrg()
  const types = useFacilityTypes()
  const id = useId().replace(/:/g, '')
  const [params, setParams] = useSearchParams()
  const today = clubToday(org.timezone)
  const fromParam = params.get('from') ?? ''
  const toParam = params.get('to') ?? ''
  const to = DATE.test(toParam) && toParam <= today ? toParam : today
  const from =
    DATE.test(fromParam) && fromParam <= to
      ? fromParam
      : format(subDays(parseISO(to), 29), 'yyyy-MM-dd')
  const isManager = org.role === 'owner' || org.role === 'admin'
  const courts = useCourtReport(org.orgId, from, to, isManager)
  const revenue = useRevenueReport(org.orgId, from, to, isManager)
  const memberships = useMembershipReport(org.orgId, from, to, isManager)
  const sport = (key: string) =>
    key === 'membership'
      ? 'Memberships'
      : key === 'other'
        ? 'Other'
        : facilityTypeName(types.data, key)
  const money = (n: number) => formatMoney(n, org.currency)
  const range = `${format(parseISO(from), 'MMM d, yyyy')} – ${format(parseISO(to), 'MMM d, yyyy')}`
  const fileRange = `${from}_to_${to}`

  if (!isManager) {
    return (
      <AppPage title="Reports">
        <Card>
          <EmptyState
            title="Reports are for owners and admins"
            description="Ask the club owner if you need a report."
          />
        </Card>
      </AppPage>
    )
  }

  function setRange(next: { from?: string; to?: string }) {
    const p = new URLSearchParams(params)
    if (next.from !== undefined) p.set('from', next.from)
    if (next.to !== undefined) p.set('to', next.to)
    setParams(p, { replace: true })
  }

  const categories = byCategory(revenue.data ?? [])
  const totals = categories.reduce(
    (t, c) => ({ paid: t.paid + c.paid, refunded: t.refunded + c.refunded, net: t.net + c.net }),
    { paid: 0, refunded: 0, net: 0 },
  )

  return (
    <AppPage
      title="Reports"
      subtitle={`Court use, money taken and memberships, ${range} (club time).`}
      actions={
        <Button
          variant="outline"
          className="print-hide"
          onClick={() => {
            window.print()
          }}
        >
          <Printer aria-hidden="true" />
          Print
        </Button>
      }
    >
      <div className="flex flex-col gap-4 md:gap-6">
        <fieldset className="print-hide flex flex-wrap items-end gap-4">
          <legend className="sr-only">Date range</legend>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-from`} className="text-sm font-medium">
              From
            </label>
            <input
              id={`${id}-from`}
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                if (DATE.test(e.target.value)) setRange({ from: e.target.value })
              }}
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-to`} className="text-sm font-medium">
              To
            </label>
            <input
              id={`${id}-to`}
              type="date"
              value={to}
              min={from}
              max={today}
              onChange={(e) => {
                if (DATE.test(e.target.value)) setRange({ to: e.target.value })
              }}
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
            />
          </div>
          <p className="pb-3 text-sm text-muted-foreground">Up to one year.</p>
        </fieldset>

        <ReportSection
          title="Money taken"
          description="Payments recorded minus refunds, on the day they were recorded."
          query={revenue}
          onExport={() => {
            downloadCsv(
              `revenue_${fileRange}.csv`,
              toCsv(
                [
                  { header: 'Date', value: (r) => r.day },
                  { header: 'Category', value: (r) => sport(r.category) },
                  { header: 'Payments', value: (r) => r.payments },
                  { header: `Paid (${org.currency})`, value: (r) => r.paid },
                  { header: `Refunded (${org.currency})`, value: (r) => r.refunded },
                  { header: `Net (${org.currency})`, value: (r) => r.net },
                ],
                revenue.data ?? [],
              ),
            )
          }}
        >
          <DataTable
            caption={`Money taken by category, ${range}`}
            rows={categories}
            rowKey={(r) => r.category}
            emptyTitle="No payments in this range"
            emptyDescription="Payments recorded at the desk appear here."
            columns={[
              { id: 'cat', header: 'Category', cell: (r) => sport(r.category) },
              {
                id: 'n',
                header: 'Payments',
                align: 'right',
                cell: (r) => r.payments,
                sortValue: (r) => r.payments,
              },
              {
                id: 'paid',
                header: 'Paid',
                align: 'right',
                cell: (r) => money(r.paid),
                sortValue: (r) => r.paid,
              },
              {
                id: 'ref',
                header: 'Refunded',
                align: 'right',
                cell: (r) => money(r.refunded),
                sortValue: (r) => r.refunded,
              },
              {
                id: 'net',
                header: 'Net',
                align: 'right',
                cell: (r) => money(r.net),
                sortValue: (r) => r.net,
              },
            ]}
          />
          {categories.length > 0 ? (
            <p className="text-sm">
              Total: <span className="tabular font-semibold">{money(totals.net)}</span> net (
              {money(totals.paid)} paid, {money(totals.refunded)} refunded)
            </p>
          ) : null}
        </ReportSection>

        <ReportSection
          title="Court use"
          description="Hours booked or held (blocks, classes) out of the hours each court is open."
          query={courts}
          onExport={() => {
            downloadCsv(
              `court-use_${fileRange}.csv`,
              toCsv<CourtRow>(
                [
                  { header: 'Sport', value: (r) => facilityTypeName(types.data, r.facilityType) },
                  { header: 'Facility', value: (r) => r.facilityName },
                  { header: 'Court', value: (r) => r.resourceName },
                  { header: 'Open hours', value: (r) => r.openHours },
                  { header: 'Used hours', value: (r) => r.usedHours },
                  { header: 'Use %', value: (r) => utilisationPercent(r.usedHours, r.openHours) },
                  { header: 'Bookings', value: (r) => r.bookings },
                  { header: `Booked value (${org.currency})`, value: (r) => r.bookedValue },
                ],
                courts.data ?? [],
              ),
            )
          }}
        >
          <DataTable
            caption={`Court use, ${range}`}
            rows={courts.data ?? []}
            rowKey={(r) => r.resourceId}
            emptyTitle="No courts yet"
            emptyDescription="Add courts under your facilities to see how they’re used."
            columns={[
              {
                id: 'court',
                header: 'Court',
                cell: (r) => `${r.resourceName} · ${r.facilityName}`,
                sortValue: (r) => r.resourceName,
              },
              {
                id: 'use',
                header: 'Use',
                align: 'right',
                cell: (r) => `${String(utilisationPercent(r.usedHours, r.openHours))}%`,
                sortValue: (r) => utilisationPercent(r.usedHours, r.openHours),
              },
              {
                id: 'hours',
                header: 'Hours used / open',
                align: 'right',
                cell: (r) => `${String(r.usedHours)} / ${String(r.openHours)}`,
              },
              {
                id: 'n',
                header: 'Bookings',
                align: 'right',
                cell: (r) => r.bookings,
                sortValue: (r) => r.bookings,
              },
              {
                id: 'value',
                header: 'Booked value',
                align: 'right',
                cell: (r) => (r.bookedValue === null ? '—' : money(r.bookedValue)),
                sortValue: (r) => r.bookedValue ?? 0,
              },
            ]}
          />
        </ReportSection>

        <ReportSection
          title="Memberships"
          description="Running today, ending in the next 30 days, and sold in this range."
          query={memberships}
          onExport={() => {
            downloadCsv(
              `memberships_${fileRange}.csv`,
              toCsv<MembershipRow>(
                [
                  { header: 'Plan', value: (r) => r.planName },
                  { header: 'Active today', value: (r) => r.active },
                  { header: 'Ending in 30 days', value: (r) => r.ending30d },
                  { header: 'Sold in range', value: (r) => r.sold },
                ],
                memberships.data ?? [],
              ),
            )
          }}
        >
          <DataTable
            caption={`Memberships by plan, ${range}`}
            rows={memberships.data ?? []}
            rowKey={(r) => r.planId}
            emptyTitle="No membership plans"
            emptyDescription="Create plans under Members to sell memberships."
            columns={[
              { id: 'plan', header: 'Plan', cell: (r) => r.planName, sortValue: (r) => r.planName },
              {
                id: 'active',
                header: 'Active today',
                align: 'right',
                cell: (r) => r.active,
                sortValue: (r) => r.active,
              },
              {
                id: 'ending',
                header: 'Ending in 30 days',
                align: 'right',
                cell: (r) => r.ending30d,
                sortValue: (r) => r.ending30d,
              },
              {
                id: 'sold',
                header: 'Sold in range',
                align: 'right',
                cell: (r) => r.sold,
                sortValue: (r) => r.sold,
              },
            ]}
          />
        </ReportSection>
      </div>
    </AppPage>
  )
}

function ReportSection({
  title,
  description,
  query,
  onExport,
  children,
}: {
  title: string
  description: string
  query: { isPending: boolean; isError: boolean; refetch: () => unknown }
  onExport: () => void
  children: ReactNode
}) {
  return (
    <Card className="print-avoid-break flex flex-col gap-4">
      <CardHeader
        title={title}
        actions={
          <Button
            variant="outline"
            size="sm"
            className="print-hide"
            disabled={query.isPending || query.isError}
            aria-label={`Export CSV: ${title}`}
            onClick={onExport}
          >
            <Download aria-hidden="true" />
            Export CSV
          </Button>
        }
      />
      <p className="-mt-2 text-sm text-muted-foreground">{description}</p>
      {query.isPending ? (
        <PageLoading label={`Loading ${title.toLowerCase()}…`} />
      ) : query.isError ? (
        <PageError
          message={`We couldn’t load ${title.toLowerCase()}.`}
          retryLabel="Try again"
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : (
        children
      )}
    </Card>
  )
}
