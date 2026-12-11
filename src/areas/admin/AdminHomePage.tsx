import { format, parseISO } from 'date-fns'
import { AlertTriangle, Building2, CalendarDays, CircleAlert, Users } from 'lucide-react'
import { Link } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { DataTable } from '@/components/ui/data-table'
import { KpiCard } from '@/components/ui/kpi-card'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { companyStatusLabel, companyStatusStyle } from '@/features/companies/status'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { usePlatformOverview } from '@/features/platform/hooks'

/** Super admin dashboard: companies, users against their limits, bookings today, past due. */
export function AdminHomePage() {
  const overview = usePlatformOverview()
  const types = useFacilityTypes()

  return (
    <AppPage title="Super admin console" subtitle="Every company on the platform at a glance.">
      {overview.isPending ? (
        <PageLoading label="Loading platform figures…" />
      ) : overview.isError ? (
        <PageError
          message="We couldn’t load platform figures."
          retryLabel="Try again"
          onRetry={() => {
            void overview.refetch()
          }}
        />
      ) : (
        <div className="flex flex-col gap-4 md:gap-6">
          <section
            aria-label="Platform today"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4"
          >
            <KpiCard
              label="Active companies"
              icon={<Building2 />}
              value={String(overview.data.filter((c) => c.status === 'active').length)}
              period={`${String(overview.data.filter((c) => c.status === 'suspended').length)} suspended`}
            />
            <KpiCard
              label="Active users"
              icon={<Users />}
              value={String(overview.data.reduce((n, c) => n + c.usersActive, 0))}
              period={`${String(overview.data.filter((c) => c.maxUsers !== null && c.usersActive >= c.maxUsers).length)} companies at their limit`}
            />
            <KpiCard
              label="Bookings today"
              icon={<CalendarDays />}
              value={String(overview.data.reduce((n, c) => n + c.bookingsToday, 0))}
              period="Each club’s own day"
            />
            <KpiCard
              label="Past due"
              icon={<CircleAlert />}
              value={String(overview.data.filter((c) => c.pastDue).length)}
              period="Active, paid-until date passed"
            />
          </section>
          <DataTable
            caption="Companies"
            rows={overview.data}
            rowKey={(c) => c.orgId}
            filterLabel="Filter companies"
            emptyTitle="No companies yet"
            emptyDescription="Create the first company under Companies."
            columns={[
              {
                id: 'name',
                header: 'Company',
                sortValue: (c) => c.name,
                cell: (c) => (
                  <Link
                    to={`/admin/companies/${c.orgId}/users`}
                    className="font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {c.name}
                  </Link>
                ),
              },
              {
                id: 'status',
                header: 'Status',
                sortValue: (c) => c.status,
                cell: (c) => {
                  const { className, Icon } = companyStatusStyle(c.status)
                  return (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}
                    >
                      <Icon aria-hidden="true" className="size-3" />
                      {companyStatusLabel(c.status)}
                    </span>
                  )
                },
              },
              {
                id: 'paid',
                header: 'Paid until',
                sortValue: (c) => c.paidUntil ?? '',
                cell: (c) =>
                  c.paidUntil === null ? (
                    '—'
                  ) : (
                    <span
                      className={
                        c.pastDue ? 'inline-flex items-center gap-1 font-medium text-danger' : ''
                      }
                    >
                      {c.pastDue ? <AlertTriangle aria-hidden="true" className="size-3.5" /> : null}
                      {format(parseISO(c.paidUntil), 'MMM d, yyyy')}
                      {c.pastDue ? ' (past due)' : ''}
                    </span>
                  ),
              },
              {
                id: 'users',
                header: 'Users / limit',
                align: 'right',
                sortValue: (c) => c.usersActive,
                cell: (c) =>
                  `${String(c.usersActive)} / ${c.maxUsers === null ? 'no limit' : String(c.maxUsers)}`,
              },
              {
                id: 'features',
                header: 'Features',
                cell: (c) =>
                  c.enabledFeatures.length === 0
                    ? 'None'
                    : c.enabledFeatures.map((f) => facilityTypeName(types.data, f)).join(', '),
              },
              {
                id: 'today',
                header: 'Bookings today',
                align: 'right',
                sortValue: (c) => c.bookingsToday,
                cell: (c) => c.bookingsToday,
              },
            ]}
          />
        </div>
      )}
    </AppPage>
  )
}
