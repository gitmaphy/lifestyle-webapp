import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SidePanel } from '@/components/ui/side-panel'
import { ORG_ROLES } from '../../../../supabase/functions/_shared/add-org-user'
import type { OrgRole, OrgUser } from '../api'
import { memberChangeErrorMessage, roleLabel, statusLabel } from '../copy'
import { useSetMemberRole, useSetMemberStatus } from '../hooks'

/**
 * Change a person's role, or remove / restore their access: the super admin, or the club's
 * owner/admin for people who aren't owners (ADR-031; the database enforces the same rules).
 */
export function EditUserPanel({
  orgId,
  user,
  maxUsers,
  allowOwner = true,
  onClose,
}: {
  orgId: string
  user: OrgUser
  maxUsers: number | null
  /** false on the club side: the owner role is not offered. */
  allowOwner?: boolean
  onClose: () => void
}) {
  const roles = allowOwner ? ORG_ROLES : ORG_ROLES.filter((r) => r !== 'owner')
  const roleId = useId()
  const setRole = useSetMemberRole(orgId)
  const setStatus = useSetMemberStatus(orgId)
  const [role, setRoleValue] = useState<OrgRole>(user.role)
  const [roleError, setRoleError] = useState<string | null>(null)
  const [confirmStatus, setConfirmStatus] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const name = user.fullName ?? user.email ?? 'this person'
  const deactivating = user.status === 'active'

  const saveRole = async () => {
    setRoleError(null)
    try {
      await setRole.mutateAsync({ userId: user.userId, role })
      toast.success('Role updated')
    } catch (error) {
      setRoleError(memberChangeErrorMessage(error, maxUsers))
    }
  }

  const changeStatus = async () => {
    setStatusError(null)
    try {
      await setStatus.mutateAsync({
        userId: user.userId,
        status: deactivating ? 'inactive' : 'active',
      })
      toast.success(deactivating ? 'Access removed' : 'Access restored')
      setConfirmStatus(false)
    } catch (error) {
      setStatusError(memberChangeErrorMessage(error, maxUsers))
    }
  }

  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={`Edit ${name}`}
      {...(user.email ? { description: user.email } : {})}
    >
      <div className="flex flex-col gap-3">
        <label htmlFor={roleId} className="text-sm font-medium">
          Role
        </label>
        <div className="flex flex-wrap gap-2">
          <select
            id={roleId}
            value={role}
            aria-describedby={roleError ? `${roleId}-error` : undefined}
            aria-invalid={roleError ? true : undefined}
            onChange={(e) => {
              setRoleValue(e.target.value as OrgRole)
            }}
            className="min-h-11 flex-1 rounded-control border border-border-strong bg-surface px-3 text-base"
          >
            {roles.map((r) => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>
          <Button
            onClick={() => void saveRole()}
            disabled={role === user.role || setRole.isPending}
          >
            {setRole.isPending ? 'Saving…' : 'Save role'}
          </Button>
        </div>
        {roleError ? (
          <p id={`${roleId}-error`} role="alert" className="text-sm text-danger">
            {roleError}
          </p>
        ) : null}
      </div>

      <section aria-labelledby={`${roleId}-danger`} className="mt-8 flex flex-col gap-3">
        <h3 id={`${roleId}-danger`} className="text-base font-semibold text-danger">
          Danger zone
        </h3>
        <div className="flex flex-col gap-3 rounded-panel border border-danger/50 p-4">
          <p className="text-sm text-muted-foreground">
            Status: {statusLabel(user.status)}.{' '}
            {deactivating
              ? 'Removing access frees a seat and keeps their history.'
              : 'Restoring access uses a seat again.'}
          </p>
          <div>
            <Button
              variant={deactivating ? 'danger' : 'outline'}
              size="sm"
              onClick={() => {
                setStatusError(null)
                setConfirmStatus(true)
              }}
            >
              {deactivating ? 'Remove access' : 'Restore access'}
            </Button>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmStatus}
        onOpenChange={setConfirmStatus}
        title={deactivating ? `Remove ${name}’s access?` : `Restore ${name}’s access?`}
        description={
          deactivating
            ? 'They lose access to this club right away, until you restore it. Their bookings and history are kept.'
            : 'They’ll be able to use this club again with the same role.'
        }
        confirmLabel={deactivating ? 'Remove access' : 'Restore access'}
        pendingLabel="Saving…"
        tone={deactivating ? 'danger' : 'default'}
        pending={setStatus.isPending}
        error={statusError}
        onConfirm={() => void changeStatus()}
      />
    </SidePanel>
  )
}
