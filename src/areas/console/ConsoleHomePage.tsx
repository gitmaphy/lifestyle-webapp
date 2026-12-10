import { subDays, format, parseISO } from 'date-fns'
import { CalendarDays, CircleDollarSign, Gauge, IdCard, ScanLine, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Card, CardHeader } from '@/components/ui/card'
import { ChartCard, TrendAreaChart } from '@/components/ui/charts'
import { KpiCard } from '@/components/ui/kpi-card'
import { PageError } from '@/components/ui/page-status'
import { ProgressList } from '@/components/ui/progress-list'
import { EmptyState } from '@/components/ui/states'
import { buttonVariants } from '@/components/ui/button-variants'
import { useCurrentOrg } from '@/features/auth/current-org'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { useCourtReport, useRevenueReport, useTodayReport } from '@/features/reports/hooks'
import {
  changePercent,
  courtUseBySport,
  dailyNet,
  utilisationPercent,
} from '@/features/reports/summary'
import { formatMoney } from '@/lib/money'
import { clubToday } from '@/lib/zoned-time'

/**
 * Club dashboard (CLAUDE.md §6.7): today at a glance. Owners and admins also see money; front
 * desk sees counts only (the database leaves money out for them). Only enabled features show.
 */
export function ConsoleHomePage() {
  const org = useCurrentOrg()
  const types = useFacilityTypes()
  const today = clubToday(org.timezone)
  const from30 = format(subDays(parseISO(today), 29), 'yyyy-MM-dd')
  const isManager = org.role === 'owner' || org.role === 'admin'
  const canSee = isManager || org.role === 'staff'
  const report = useTodayReport(org.orgId, canSee)
  const courts = useCourtReport(org.orgId, today, today, canSee)
  const revenue = useRevenueReport(org.orgId, from30, today, isManager)
  const hasCourts = org.enabledFeatures.some((f) => f !== 'gym')
  const hasGym = org.enabledFeatures.includes('gym')

  if (!canSee) {
    return (
      <AppPage title={`${org.name} console`} subtitle="Today at your club.">
        <Card>
          <EmptyState
            icon={<CalendarDays />}
            title="Your lessons are under Coaches"
            description="The club dashboard is for the front desk and managers."
          />
        </Card>
      </AppPage>
    )
  }

  const data = report.data
  const revenueChange =
    data?.revenue30d != null && data.revenuePrev30d != null
      ? changePercent(data.revenue30d, data.revenuePrev30d)
      : null
  const money = (n: number | null) =>
    n === null ? '—' : formatMoney(n, data?.currency ?? org.currency)
  const sports = courtUseBySport(courts.data ?? [])
  const chartRows = dailyNet(revenue.data ?? [], from30, today).map((r) => ({
    day: format(parseISO(r.day), 'MMM d'),
    net: r.net,
  }))

  return (
    <AppPage
      title={`${org.name} console`}
      subtitle="Today at your club."
      actions={
        isManager ? (
          <Link to={`/app/${org.slug}/reports`} className={buttonVariants({ variant: 'outline' })}>
            Open reports
          </Link>
        ) : null
      }
    >
      {report.isError ? (
        <PageError
          message="We couldn’t load today’s numbers."
          retryLabel="Try again"
          onRetry={() => {
            void report.refetch()
          }}
        />
      ) : (
        <div className="flex flex-col gap-4 md:gap-6">
          <section
            aria-label="Today"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 xl:grid-cols-4"
          >
            {hasCourts ? (
              <KpiCard
                label="Bookings today"
                icon={<CalendarDays />}
                value={data ? String(data.bookingsToday) : '…'}
                period="Today"
              />
            ) : null}
            {hasCourts ? (
              <KpiCard
                label="Court use today"
                icon={<Gauge />}
                value={
                  data ? `${String(utilisationPercent(data.usedHours, data.openHours))}%` : '…'
                }
                period={
                  data ? `${String(data.usedHours)} of ${String(data.openHours)} hours` : 'Today'
                }
              />
            ) : null}
            {hasGym ? (
              <KpiCard
                label="Gym check-ins"
                icon={<ScanLine />}
                value={data ? String(data.checkInsToday) : '…'}
                period="Today"
              />
            ) : null}
            <KpiCard
              label="Active memberships"
              icon={<IdCard />}
              value={data ? String(data.activeMemberships) : '…'}
              period={data ? `${String(data.expiringSoon)} ending in 7 days` : 'Today'}
            />
            <KpiCard
              label="Unpaid reservations"
              icon={<Wallet />}
              value={data ? String(data.unpaidReservations) : '…'}
              period={data?.owed != null ? `${money(data.owed)} to collect` : 'Up to today'}
            />
            {isManager ? (
              <KpiCard
                label="Revenue, last 30 days"
                icon={<CircleDollarSign />}
                value={data ? money(data.revenue30d) : '…'}
                period={data ? `Today ${money(data.revenueToday)}` : 'Last 30 days'}
                {...(revenueChange === null
                  ? {}
                  : { change: revenueChange, comparedTo: 'the 30 days before' })}
              />
            ) : null}
          </section>

          <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-3">
            {isManager ? (
              <div className="lg:col-span-2">
                <ChartCard
                  title="Money taken per day"
                  series={[{ key: 'net', label: 'Taken minus refunds' }]}
                  rows={chartRows}
                  categoryKey="day"
                  categoryLabel="Day"
                >
                  <TrendAreaChart
                    rows={chartRows}
                    categoryKey="day"
                    series={[{ key: 'net', label: 'Taken minus refunds' }]}
                  />
                </ChartCard>
              </div>
            ) : null}
            {hasCourts ? (
              <Card className="flex flex-col gap-4">
                <CardHeader title="Court use today" />
                {sports.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No courts are open today.</p>
                ) : (
                  <ProgressList
                    label="Court use today by sport"
                    items={sports.map((s) => ({
                      label: facilityTypeName(types.data, s.sport),
                      value: `${String(utilisationPercent(s.used, s.open))}%`,
                      percent: utilisationPercent(s.used, s.open),
                    }))}
                  />
                )}
              </Card>
            ) : null}
          </div>
        </div>
      )}
    </AppPage>
  )
}
