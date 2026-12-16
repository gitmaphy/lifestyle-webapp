import type { AddOrgUserErrorCode } from '../../../supabase/functions/_shared/add-org-user'
import type { MemberStatus, OrgRole } from './api'

export function roleLabel(role: OrgRole): string {
  switch (role) {
    case 'owner':
      return 'Owner'
    case 'admin':
      return 'Admin'
    case 'staff':
      return 'Front desk'
    case 'coach':
      return 'Coach'
    case 'member':
      return 'Member'
  }
}

export function statusLabel(status: MemberStatus): string {
  switch (status) {
    case 'active':
      return 'Active'
    case 'inactive':
      return 'Deactivated'
  }
}

export function limitMessage(max: number | null): string {
  return max === null
    ? 'This company has reached its user limit.'
    : `This company has reached its ${String(max)}-user limit. Remove someone’s access first. The platform admin can raise the limit.`
}

/** Message for each error the add-user function can return. */
export function addUserErrorMessage(
  code: AddOrgUserErrorCode | 'network',
  max: number | null,
): string {
  switch (code) {
    case 'org_user_limit_reached':
      return limitMessage(max)
    case 'already_member':
      return 'This person is already in this company. If their access was removed, restore it from their row.'
    case 'owner_not_allowed':
      return 'Only the platform admin can add an owner. Choose another role.'
    case 'forbidden':
    case 'not_signed_in':
      return 'You don’t have permission to add people to this club. If the club is suspended, people can’t be added until it’s active again.'
    case 'unknown_company':
      return 'This company no longer exists. Go back to the company list.'
    case 'rate_limited':
      return 'You’ve added a lot of people in a short time. Wait a few minutes, then try again.'
    case 'invalid_input':
      return 'Some details weren’t accepted. Check the form and try again.'
    case 'invite_failed':
      return 'We couldn’t send the invite email. Check the address and try again.'
    case 'network':
    case 'server_error':
      return 'Couldn’t add this person. Check your connection and try again.'
  }
}

/** Message for role/status changes (database errors). */
export function memberChangeErrorMessage(error: unknown, max: number | null): string {
  const hint =
    typeof error === 'object' && error !== null && 'hint' in error ? String(error.hint) : ''
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  if (hint === 'org_user_limit_reached') return limitMessage(max)
  if (hint === 'owner_role_super_admin_only')
    return 'Only the platform admin can add or change an owner.'
  if (hint === 'own_membership') return 'You can’t change your own role or access.'
  if (hint === 'org_inactive')
    return 'This club is suspended, so people can’t be changed right now.'
  if (code === '42501')
    return 'You don’t have permission to do this. Sign in again, then try again.'
  if (code === 'P0002') return 'This person is no longer in this company. Refresh the list.'
  return 'Couldn’t save the change. Check your connection and try again.'
}
