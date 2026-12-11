import { Eye, Pencil, Plus, Users } from 'lucide-react'
import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card } from '@/components/ui/card'
import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import type { Company, CompanyStatus } from '@/features/companies/api'
import { CompanyLinksButton } from '@/features/companies/components/CompanyLinksDialog'
import { CompanyFormPanel } from '@/features/companies/components/CompanyFormPanel'
import { CompanyStatusBadge } from '@/features/companies/components/CompanyStatusBadge'
import { companyStatusLabel } from '@/features/companies/status'
import { useCompanies, useTimezones } from '@/features/companies/hooks'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { supportViewPath } from '@/features/support/support-context'
import type { FacilityType } from '@/features/facility-types/api'

const STATUS_FILTERS = ['all', 'active', 'suspended', 'archived'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

function readStatusFilter(value: string | null): StatusFilter {
  return STATUS_FILTERS.find((s) => s === value) ?? 'all'
}

const dateFormat = new Intl.DateTimeFormat('en-PH', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

/** Panel state: closed, creating, or editing a company by id (looked up fresh from the list). */
type PanelState = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; id: string }

function columns(types: FacilityType[] | undefined): DataTableColumn<Company>[] {
  return [
    {
      id: 'name',
      header: 'Company',
      sortValue: (c) => `${c.name} ${c.slug}`,
      cell: (c) => (
        <div className="flex flex-col">
          <span className="font-medium">{c.name}</span>
          <span className="font-mono text-xs text-muted-foreground">{c.slug}</span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      sortValue: (c) => companyStatusLabel(c.status),
      cell: (c) => <CompanyStatusBadge status={c.status} />,
    },
    {
      id: 'features',
      header: 'Features',
      sortValue: (c) => c.enabledFeatures.map((f) => facilityTypeName(types, f)).join(', '),
      cell: (c) =>
        c.enabledFeatures.length === 0 ? (
          <span className="text-muted-foreground">None</span>
        ) : (
          c.enabledFeatures.map((f) => facilityTypeName(types, f)).join(', ')
        ),
    },
    {
      id: 'users',
      header: 'Users',
      align: 'right',
      sortValue: (c) => c.usersUsed,
      cell: (c) => (
        <span className={c.maxUsers !== null && c.usersUsed >= c.maxUsers ? 'text-warning' : ''}>
          {c.usersUsed} / {c.maxUsers ?? 'No limit'}
          {c.maxUsers !== null && c.usersUsed >= c.maxUsers ? (
            <span className="sr-only"> (limit reached)</span>
          ) : null}
        </span>
      ),
    },
    {
      id: 'paidUntil',
      header: 'Paid until',
      sortValue: (c) => c.paidUntil ?? '',
      cell: (c) =>
        c.paidUntil ? (
          dateFormat.format(new Date(`${c.paidUntil}T00:00:00`))
        ) : (
          <span className="text-muted-foreground">Not set</span>
        ),
    },
  ]
}

/** Super admin → Companies (session 006): list, create, edit features and limits, lifecycle. */
export function CompaniesPage() {
  const companies = useCompanies()
  const facilityTypes = useFacilityTypes()
  const timezones = useTimezones()
  // The form needs the feature catalogue and the time zones before it can open.
  const formReady = facilityTypes.data !== undefined && timezones.data !== undefined
  const formError = facilityTypes.isError || timezones.isError
  const [params, setParams] = useSearchParams()
  const statusFilter = readStatusFilter(params.get('status'))
  const [panel, setPanel] = useState<PanelState>({ mode: 'closed' })
  const [panelKey, setPanelKey] = useState(0)
  const statusId = useId()

  const openPanel = (next: PanelState) => {
    setPanelKey((k) => k + 1)
    setPanel(next)
  }

  const rows = (companies.data ?? []).filter(
    (c) => statusFilter === 'all' || c.status === statusFilter,
  )
  const editing =
    panel.mode === 'edit' ? (companies.data?.find((c) => c.id === panel.id) ?? null) : null

  const newButton = (
    <Button
      onClick={() => {
        openPanel({ mode: 'create' })
      }}
      disabled={!formReady}
    >
      <Plus aria-hidden="true" />
      New company
    </Button>
  )

  return (
    <AppPage
      title="Companies"
      subtitle="Clubs on the platform, their features and user limits."
      actions={newButton}
    >
      {formError ? (
        <Card>
          <ErrorState
            message="Couldn’t load the feature list or time zones, so companies can’t be created or edited right now."
            onRetry={() => {
              if (facilityTypes.isError) void facilityTypes.refetch()
              if (timezones.isError) void timezones.refetch()
            }}
          />
        </Card>
      ) : null}
      <Card>
        {companies.isPending ? (
          <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading companies">
            <Skeleton className="h-11 w-64" />
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : companies.isError ? (
          <ErrorState message="Couldn’t load companies." onRetry={() => void companies.refetch()} />
        ) : companies.data.length === 0 ? (
          <EmptyState
            title="No companies yet"
            description="Create the first club on the platform, then choose its features and user limit."
            action={newButton}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 sm:max-w-xs">
              <label htmlFor={statusId} className="text-sm font-medium">
                Status
              </label>
              <select
                id={statusId}
                value={statusFilter}
                onChange={(e) => {
                  const value = readStatusFilter(e.target.value)
                  setParams(
                    (prev) => {
                      const next = new URLSearchParams(prev)
                      if (value === 'all') next.delete('status')
                      else next.set('status', value)
                      return next
                    },
                    { replace: true },
                  )
                }}
                className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-sm"
              >
                <option value="all">All statuses</option>
                {(['active', 'suspended', 'archived'] as const satisfies CompanyStatus[]).map(
                  (s) => (
                    <option key={s} value={s}>
                      {companyStatusLabel(s)}
                    </option>
                  ),
                )}
              </select>
            </div>
            <DataTable
              caption="Companies"
              filterLabel="Search companies"
              columns={columns(facilityTypes.data)}
              rows={rows}
              rowKey={(c) => c.id}
              emptyTitle="No companies match"
              emptyDescription="Try another name or status."
              rowActions={(c) => (
                <div className="flex flex-wrap justify-end gap-1">
                  <CompanyLinksButton name={c.name} slug={c.slug} />
                  <Link
                    to={`/admin/companies/${c.id}/users`}
                    aria-label={`Users of ${c.name}`}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    <Users aria-hidden="true" />
                    Users
                  </Link>
                  <Link
                    to={supportViewPath(c.id)}
                    aria-label={`Open ${c.name} in support view`}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    <Eye aria-hidden="true" />
                    Support view
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={!formReady}
                    aria-label={`Edit ${c.name}`}
                    onClick={() => {
                      openPanel({ mode: 'edit', id: c.id })
                    }}
                  >
                    <Pencil aria-hidden="true" />
                    Edit
                  </Button>
                </div>
              )}
            />
          </div>
        )}
      </Card>

      {facilityTypes.data && timezones.data && (panel.mode === 'create' || editing) ? (
        <CompanyFormPanel
          key={panelKey}
          open
          onOpenChange={(open) => {
            if (!open) setPanel({ mode: 'closed' })
          }}
          company={editing}
          facilityTypes={facilityTypes.data}
          timezones={timezones.data}
        />
      ) : null}
    </AppPage>
  )
}
