import { CalendarCheck, Download, MoreHorizontal, Users, Wallet } from 'lucide-react'
import { useState } from 'react'
import { ConsoleShell } from '@/app/shell/ConsoleShell'
import { adminNav } from '@/app/shell/nav'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { ChartCard, DonutChart, PairedBarChart, TrendAreaChart } from '@/components/ui/charts'
import { DataTable } from '@/components/ui/data-table'
import { KpiCard } from '@/components/ui/kpi-card'
import { ProgressList } from '@/components/ui/progress-list'
import {
  CopyField,
  DangerZone,
  Panel,
  PanelFooter,
  PanelRow,
  SettingsPage,
  SettingsSection,
} from '@/components/ui/settings'
import { SidePanel } from '@/components/ui/side-panel'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'

/*
 * Component preview with SAMPLE DATA ONLY (placeholder clubs and numbers). Included in a build
 * only when VITE_ENABLE_UI_KIT=true (used by E2E and for design review); never in production.
 */

const revenue = [
  { month: 'Jul', current: 182, previous: 150 },
  { month: 'Aug', current: 196, previous: 171 },
  { month: 'Sep', current: 214, previous: 188 },
  { month: 'Oct', current: 205, previous: 199 },
  { month: 'Nov', current: 241, previous: 207 },
  { month: 'Dec', current: 263, previous: 219 },
]

const courtHours = [
  { court: 'Court 1', booked: 92, available: 120 },
  { court: 'Court 2', booked: 78, available: 120 },
  { court: 'Court 3', booked: 61, available: 120 },
  { court: 'Court 4', booked: 44, available: 120 },
]

const byFacility = [
  { facility: 'Pickleball', bookings: 412 },
  { facility: 'Tennis', bookings: 236 },
  { facility: 'Gym', bookings: 128 },
]

type SampleMember = { id: string; name: string; plan: string; visits: number }
const members: SampleMember[] = [
  { id: 'm1', name: 'Member 1', plan: 'Monthly', visits: 12 },
  { id: 'm2', name: 'Member 2', plan: 'Annual', visits: 31 },
  { id: 'm3', name: 'Member 3', plan: 'Day pass', visits: 2 },
  { id: 'm4', name: 'Member 4', plan: 'Monthly', visits: 7 },
]

export function UiKitPage() {
  const [panelOpen, setPanelOpen] = useState(false)
  const [name, setName] = useState('Club A')
  const savedName = 'Club A'

  return (
    <ConsoleShell areaLabel="UI kit preview" nav={adminNav()}>
      <AppPage
        title="UI kit (sample data)"
        subtitle="Every shared component with placeholder data."
        actions={
          <Button>
            <Download aria-hidden="true" />
            Export report
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4">
          <KpiCard
            label="Bookings"
            icon={<CalendarCheck aria-hidden="true" className="size-4" />}
            value="776"
            period="Last 30 days"
            change={32.8}
            comparedTo="previous 30 days"
          />
          <KpiCard
            label="Revenue"
            icon={<Wallet aria-hidden="true" className="size-4" />}
            value="₱263,400"
            period="Last 30 days"
            change={12.1}
            comparedTo="previous 30 days"
          />
          <KpiCard
            label="Active members"
            icon={<Users aria-hidden="true" className="size-4" />}
            value="1,284"
            period="Today"
            change={0}
            comparedTo="yesterday"
          />
          <KpiCard
            label="Cancellations"
            value="18"
            period="Last 30 days"
            change={6.4}
            higherIsBetter={false}
            comparedTo="previous 30 days"
            actions={
              <Button variant="ghost" size="sm" aria-label="Cancellations options">
                <MoreHorizontal aria-hidden="true" />
              </Button>
            }
          />
        </div>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ChartCard
              title="Revenue overview (₱ thousands)"
              series={[
                { key: 'current', label: 'This year' },
                { key: 'previous', label: 'Last year' },
              ]}
              rows={revenue}
              categoryKey="month"
              categoryLabel="Month"
            >
              <TrendAreaChart
                rows={revenue}
                categoryKey="month"
                series={[
                  { key: 'current', label: 'This year' },
                  { key: 'previous', label: 'Last year' },
                ]}
              />
            </ChartCard>
          </div>
          <ChartCard
            title="Bookings by facility"
            series={byFacility.map((f) => ({ key: f.facility, label: f.facility }))}
            tableSeries={[{ key: 'bookings', label: 'Bookings' }]}
            rows={byFacility}
            categoryKey="facility"
            categoryLabel="Facility"
          >
            <DonutChart
              rows={byFacility}
              categoryKey="facility"
              valueKey="bookings"
              centerValue="776"
              centerLabel="Bookings"
            />
          </ChartCard>
        </div>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          <ChartCard
            title="Court hours booked vs available"
            series={[
              { key: 'booked', label: 'Booked' },
              { key: 'available', label: 'Available' },
            ]}
            rows={courtHours}
            categoryKey="court"
            categoryLabel="Court"
          >
            <PairedBarChart
              rows={courtHours}
              categoryKey="court"
              series={[
                { key: 'booked', label: 'Booked' },
                { key: 'available', label: 'Available' },
              ]}
            />
          </ChartCard>
          <Card>
            <CardHeader title="Court use" />
            <ProgressList
              label="Court use this month"
              items={courtHours.map((c) => ({
                label: c.court,
                value: `${String(Math.round((c.booked / c.available) * 100))}%`,
                percent: (c.booked / c.available) * 100,
              }))}
            />
          </Card>
        </div>

        <Card>
          <CardHeader
            title="Members"
            actions={
              <Button
                size="sm"
                onClick={() => {
                  setPanelOpen(true)
                }}
              >
                Open side panel
              </Button>
            }
          />
          <DataTable
            caption="Members (sample)"
            filterLabel="Filter members"
            rows={members}
            rowKey={(m) => m.id}
            emptyTitle="No members match"
            emptyDescription="Try a different name or plan."
            columns={[
              { id: 'name', header: 'Name', cell: (m) => m.name, sortValue: (m) => m.name },
              { id: 'plan', header: 'Plan', cell: (m) => m.plan, sortValue: (m) => m.plan },
              {
                id: 'visits',
                header: 'Visits',
                cell: (m) => m.visits,
                sortValue: (m) => m.visits,
                align: 'right',
              },
            ]}
          />
        </Card>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader title="Loading" />
            <div className="flex flex-col gap-3">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-24 w-full" />
            </div>
          </Card>
          <Card>
            <CardHeader title="Empty" />
            <EmptyState
              title="No bookings yet"
              description="Add your first court to start taking bookings."
              action={<Button size="sm">Add a court</Button>}
            />
          </Card>
          <Card>
            <CardHeader title="Error" />
            <ErrorState message="We couldn’t load this card." onRetry={() => undefined} />
          </Card>
        </div>
      </AppPage>

      <SettingsPage
        headingLevel={2}
        title="Settings pattern"
        subtitle="Panels, rows, copy field, save footer, danger zone."
      >
        <SettingsSection title="General" description="Club name and identifiers.">
          <Panel
            as="form"
            onSubmit={(event) => {
              event.preventDefault()
            }}
          >
            <PanelRow label="Club name" help="Shown to members." controlId="kit-name">
              <input
                id="kit-name"
                aria-describedby="kit-name-help"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                }}
                className="min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-sm"
              />
            </PanelRow>
            <PanelRow label="Club ID" help="Use this when you contact support." controlId="kit-id">
              <CopyField id="kit-id" value="club-a" label="Club ID" />
            </PanelRow>
            <PanelFooter
              dirty={name !== savedName}
              saving={false}
              onCancel={() => {
                setName(savedName)
              }}
            />
          </Panel>
        </SettingsSection>
        <DangerZone>
          <PanelRow label="Suspend club" help="Members see a neutral page; no data is changed.">
            <Button variant="danger" size="sm">
              Suspend club
            </Button>
          </PanelRow>
        </DangerZone>
      </SettingsPage>

      <SidePanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        title="Add a court (sample)"
        description="Side panels hold create and edit forms."
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setPanelOpen(false)
              }}
            >
              Cancel
            </Button>
            <Button>Save</Button>
          </>
        }
      >
        <p className="text-sm text-muted-foreground">Form fields go here.</p>
      </SidePanel>
    </ConsoleShell>
  )
}
