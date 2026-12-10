import { BadgeCheck, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { useCurrentOrg } from '@/features/auth/current-org'
import type { ClubMember, MemberState } from '@/features/memberships/api'
import { MemberPanel } from '@/features/memberships/components/MemberPanel'
import { StateBadge } from '@/features/memberships/components/StateBadge'
import { formatDay, stateLabel } from '@/features/memberships/format'
import { useMembers } from '@/features/memberships/hooks'
import { useCanManageMemberships } from '@/features/memberships/permissions'
import { useConsoleBasePath } from '@/features/support/support-context'
import { clubToday } from '@/lib/zoned-time'

const FILTERS: (MemberState | 'all')[] = [
  'all',
  'active',
  'frozen',
  'upcoming',
  'expired',
  'used_up',
  'cancelled',
  'none',
]

/** Everyone at the club with their current membership; filter by state (kept in the URL). */
export function MembersPage() {
  const org = useCurrentOrg()
  const base = useConsoleBasePath()
  const canEdit = useCanManageMemberships()
  const members = useMembers(org.orgId)
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState<ClubMember | null>(null)
  const requested = params.get('status')
  const filter = FILTERS.find((f) => f === requested) ?? 'all'
  const today = clubToday(org.timezone)

  const rows = (members.data ?? []).filter((m) => filter === 'all' || m.state === filter)

  return (
    <AppPage
      title="Members"
      subtitle="Everyone at the club and their membership."
      actions={
        <Button asChild variant="outline">
          <Link to={`${base}/members/plans`}>
            <BadgeCheck aria-hidden="true" />
            Membership plans
          </Link>
        </Button>
      }
    >
      <Card>
        <div className="mb-4 flex flex-col gap-1.5 sm:max-w-xs">
          <label htmlFor="member-status" className="text-sm font-medium">
            Membership
          </label>
          <select
            id="member-status"
            value={filter}
            onChange={(e) => {
              const next = new URLSearchParams(params)
              if (e.target.value === 'all') next.delete('status')
              else next.set('status', e.target.value)
              setParams(next, { replace: true })
            }}
            className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
          >
            {FILTERS.map((f) => (
              <option key={f} value={f}>
                {f === 'all' ? 'All' : stateLabel(f)}
              </option>
            ))}
          </select>
        </div>
        {members.isPending ? (
          <PageLoading label="Loading members…" />
        ) : members.isError ? (
          <PageError
            message="We couldn’t load the members."
            retryLabel="Try again"
            onRetry={() => {
              void members.refetch()
            }}
          />
        ) : (
          <DataTable
            caption="Members and their memberships"
            filterLabel="Search by name or email"
            rows={rows}
            rowKey={(m) => m.userId}
            emptyTitle={filter === 'all' ? 'No one at the club yet' : 'No one matches'}
            emptyDescription={
              filter === 'all'
                ? 'The platform team adds people to the club.'
                : 'Try another membership filter.'
            }
            columns={[
              { id: 'name', header: 'Name', cell: (m) => m.name, sortValue: (m) => m.name },
              { id: 'email', header: 'Email', cell: (m) => m.email, sortValue: (m) => m.email },
              {
                id: 'plan',
                header: 'Plan',
                cell: (m) => m.planName ?? '—',
                sortValue: (m) => m.planName ?? '',
              },
              {
                id: 'state',
                header: 'Membership',
                cell: (m) => <StateBadge state={m.state} />,
                sortValue: (m) => stateLabel(m.state),
              },
              {
                id: 'ends',
                header: 'Ends',
                cell: (m) => (m.endsOn ? formatDay(m.endsOn) : '—'),
                sortValue: (m) => m.endsOn ?? '',
              },
            ]}
            rowActions={(m) => (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Open ${m.name}`}
                onClick={() => {
                  setOpen(m)
                }}
              >
                Open
                <ChevronRight aria-hidden="true" />
              </Button>
            )}
          />
        )}
      </Card>
      <MemberPanel
        key={open?.userId ?? 'none'}
        orgId={org.orgId}
        currency={org.currency}
        today={today}
        member={open}
        canEdit={canEdit}
        onClose={() => {
          setOpen(null)
        }}
      />
    </AppPage>
  )
}
