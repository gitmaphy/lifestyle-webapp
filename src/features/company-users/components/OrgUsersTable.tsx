import type { ReactNode } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { cn } from '@/lib/utils'
import type { OrgUser } from '../api'
import { roleLabel, statusLabel } from '../copy'

/** Company users table, shared by the super admin page and the club's read-only Staff list. */
export function OrgUsersTable({
  users,
  showEmail,
  rowActions,
}: {
  users: OrgUser[]
  showEmail: boolean
  rowActions?: (user: OrgUser) => ReactNode
}) {
  return (
    <DataTable
      caption="Company users"
      filterLabel="Search people"
      rows={users}
      rowKey={(u) => u.userId}
      emptyTitle="No people match"
      emptyDescription="Try another name or role."
      {...(rowActions ? { rowActions } : {})}
      columns={[
        {
          id: 'name',
          header: 'Name',
          sortValue: (u) => `${u.fullName ?? ''} ${u.email ?? ''}`,
          cell: (u) => (
            <div className="flex flex-col">
              <span className="font-medium">{u.fullName ?? 'Name not set'}</span>
              {showEmail && u.email ? (
                <span className="text-xs text-muted-foreground">{u.email}</span>
              ) : null}
            </div>
          ),
        },
        {
          id: 'role',
          header: 'Role',
          sortValue: (u) => roleLabel(u.role),
          cell: (u) => roleLabel(u.role),
        },
        {
          id: 'status',
          header: 'Status',
          sortValue: (u) => statusLabel(u.status),
          cell: (u) => (
            <span className={cn(u.status === 'inactive' && 'text-muted-foreground')}>
              {statusLabel(u.status)}
            </span>
          ),
        },
      ]}
    />
  )
}
