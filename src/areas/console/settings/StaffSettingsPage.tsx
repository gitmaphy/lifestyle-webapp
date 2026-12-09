import { Users } from 'lucide-react'
import { Panel, SettingsPage, SettingsSection } from '@/components/ui/settings'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { OrgUsersTable } from '@/features/company-users/components/OrgUsersTable'
import { UsageSummary } from '@/features/company-users/components/UsageSummary'
import { useOrgUsage, useOrgUsers } from '@/features/company-users/hooks'
import { useIsSupportView } from '@/features/support/support-context'
import { usePageTitle } from '@/hooks/use-page-title'

/**
 * Staff & roles: a read-only list of the club's people (ADR-005: only the platform team adds,
 * removes or changes people). Owners and admins also see how many of their users are used.
 */
export function StaffSettingsPage() {
  usePageTitle('Staff & roles')
  const org = useCurrentOrg()
  const support = useIsSupportView()
  const seesUsage = support || org.role === 'owner' || org.role === 'admin'
  const users = useOrgUsers(org.orgId)
  const usage = useOrgUsage(org.orgId, seesUsage)

  return (
    <SettingsPage title="Staff & roles" subtitle="Who works at your club and what they can do.">
      {seesUsage ? (
        <SettingsSection
          title="Users"
          description="Everyone added to your club counts toward its limit."
        >
          <Panel>
            <div className="px-4 py-4 sm:px-6">
              {usage.isPending ? (
                <Skeleton className="h-10 w-full" />
              ) : usage.isError ? (
                <ErrorState
                  message="Couldn’t load your user limit."
                  onRetry={() => void usage.refetch()}
                />
              ) : (
                <UsageSummary usage={usage.data} />
              )}
            </div>
          </Panel>
        </SettingsSection>
      ) : null}
      <SettingsSection
        title="Team"
        description="To add, remove or change someone, contact the platform team."
      >
        <Panel>
          <div className="p-4 sm:p-6">
            {users.isPending ? (
              <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading people">
                <Skeleton className="h-11 w-64" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : users.isError ? (
              <ErrorState message="Couldn’t load your team." onRetry={() => void users.refetch()} />
            ) : users.data.length === 0 ? (
              <EmptyState
                icon={<Users />}
                title="No one here yet"
                description="The platform team adds your staff, coaches and members."
              />
            ) : (
              <OrgUsersTable users={users.data} showEmail={support} />
            )}
          </div>
        </Panel>
      </SettingsSection>
    </SettingsPage>
  )
}
