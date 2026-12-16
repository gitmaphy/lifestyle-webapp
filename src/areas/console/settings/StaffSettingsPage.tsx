import { Pencil, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Panel, SettingsPage, SettingsSection } from '@/components/ui/settings'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useSession } from '@/features/auth/auth-context'
import { useCurrentOrg } from '@/features/auth/current-org'
import type { OrgUser } from '@/features/company-users/api'
import { AddUserPanel } from '@/features/company-users/components/AddUserPanel'
import { ClubLimits } from '@/features/company-users/components/ClubLimits'
import { EditUserPanel } from '@/features/company-users/components/EditUserPanel'
import { OrgUsersTable } from '@/features/company-users/components/OrgUsersTable'
import { useOrgLimits, useOrgUsers } from '@/features/company-users/hooks'
import { useIsSupportView } from '@/features/support/support-context'
import { usePageTitle } from '@/hooks/use-page-title'

type PanelState = { mode: 'closed' } | { mode: 'add' } | { mode: 'edit'; userId: string }

/**
 * Staff & roles (ADR-031): the club's owner and admins add people, change roles and remove or
 * restore access, within the limits the platform admin set. Owners are added and changed only by
 * the platform admin, and nobody edits their own row here. The support view stays read-only.
 */
export function StaffSettingsPage() {
  usePageTitle('Staff & roles')
  const org = useCurrentOrg()
  const session = useSession()
  const support = useIsSupportView()
  const isManager = org.role === 'owner' || org.role === 'admin'
  const canManage = isManager && !support && org.status === 'active'
  const users = useOrgUsers(org.orgId)
  const limits = useOrgLimits(org.orgId, support || isManager)
  const [panel, setPanel] = useState<PanelState>({ mode: 'closed' })

  const maxUsers = limits.data?.find((l) => l.kind === 'users')?.max ?? null
  const editable = (u: OrgUser) => u.role !== 'owner' && u.userId !== session.user.id
  const editing =
    panel.mode === 'edit' ? users.data?.find((u) => u.userId === panel.userId) : undefined
  const openAdd = () => {
    setPanel({ mode: 'add' })
  }

  return (
    <SettingsPage title="Staff & roles" subtitle="Who works at your club and what they can do.">
      {support || isManager ? (
        <SettingsSection
          title="Club limits"
          description="Set by the platform admin. Ask them if you need more."
        >
          <Panel>
            {limits.isPending ? (
              <div className="px-4 py-4 sm:px-6">
                <Skeleton className="h-24 w-full" />
              </div>
            ) : limits.isError ? (
              <div className="px-4 py-4 sm:px-6">
                <ErrorState
                  message="Couldn’t load your club’s limits."
                  onRetry={() => void limits.refetch()}
                />
              </div>
            ) : (
              <ClubLimits limits={limits.data} />
            )}
          </Panel>
        </SettingsSection>
      ) : null}
      <SettingsSection
        title="Team"
        description={
          canManage
            ? 'Add staff, coaches and members, or change their role. Only the platform admin adds or changes owners.'
            : isManager && !support
              ? 'Your club is suspended, so people can’t be changed right now.'
              : 'Your club’s owner or admins add, remove or change people.'
        }
      >
        {canManage ? (
          <div>
            <Button onClick={openAdd}>
              <UserPlus aria-hidden="true" />
              Add person
            </Button>
          </div>
        ) : null}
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
                description="Add your staff, coaches and members to get started."
                {...(canManage ? { action: <Button onClick={openAdd}>Add person</Button> } : {})}
              />
            ) : (
              <OrgUsersTable
                users={users.data}
                showEmail={support}
                {...(canManage
                  ? {
                      rowActions: (u: OrgUser) =>
                        editable(u) ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${u.fullName ?? 'person'}`}
                            onClick={() => {
                              setPanel({ mode: 'edit', userId: u.userId })
                            }}
                          >
                            <Pencil aria-hidden="true" />
                            Edit
                          </Button>
                        ) : null,
                    }
                  : {})}
              />
            )}
          </div>
        </Panel>
      </SettingsSection>

      {canManage && panel.mode === 'add' ? (
        <AddUserPanel
          orgId={org.orgId}
          companyName={org.name}
          maxUsers={maxUsers}
          allowOwner={false}
          onClose={() => {
            setPanel({ mode: 'closed' })
          }}
        />
      ) : null}
      {canManage && editing && editable(editing) ? (
        <EditUserPanel
          key={editing.userId}
          orgId={org.orgId}
          user={editing}
          maxUsers={maxUsers}
          allowOwner={false}
          onClose={() => {
            setPanel({ mode: 'closed' })
          }}
        />
      ) : null}
    </SettingsPage>
  )
}
