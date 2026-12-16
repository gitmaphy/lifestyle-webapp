import { FunctionsHttpError } from '@supabase/supabase-js'
import type {
  AddOrgUserErrorCode,
  AddOrgUserInput,
} from '../../../supabase/functions/_shared/add-org-user'
import type { Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

export type OrgRole = Database['public']['Enums']['org_role']
export type MemberStatus = Database['public']['Enums']['org_member_status']

export type OrgUser = {
  userId: string
  fullName: string | null
  /** Only returned to the super admin during a support visit. */
  email: string | null
  role: OrgRole
  status: MemberStatus
}

export type OrgUsage = { used: number; max: number | null }

/**
 * Company users (session 007). Adding goes through the Edge Function; everything else through
 * RPCs that re-check permissions in the database. Components never call Supabase directly.
 */
export async function listOrgUsers(orgId: string): Promise<OrgUser[]> {
  const { data, error } = await getSupabase().rpc('org_users', { p_org_id: orgId })
  if (error) throw error
  // Generated types mark every column non-null; full_name and email can be null.
  return data.map((row) => ({
    userId: row.user_id,
    fullName: (row.full_name as string | null) ?? null,
    email: (row.email as string | null) ?? null,
    role: row.role,
    status: row.status,
  }))
}

export async function getOrgUsage(orgId: string): Promise<OrgUsage> {
  const { data, error } = await getSupabase().rpc('org_user_usage', { p_org_id: orgId })
  if (error) throw error
  const [row] = data
  if (!row) throw new Error('Company not found')
  // Generated types mark max_users non-null; null means the company has no limit.
  const max: number | null = row.max_users
  return { used: row.users_used, max }
}

export type LimitKind = 'users' | 'coaches' | 'courts' | 'lesson_types'
export type OrgLimit = { kind: LimitKind; used: number; max: number | null }

function isLimitKind(value: string): value is LimitKind {
  return ['users', 'coaches', 'courts', 'lesson_types'].includes(value)
}

/** Used / limit for people, coaches, courts and lesson types (owner/admin or super admin). */
export async function getOrgLimits(orgId: string): Promise<OrgLimit[]> {
  const { data, error } = await getSupabase().rpc('org_limits', { p_org_id: orgId })
  if (error) throw error
  return data.flatMap((row) =>
    isLimitKind(row.kind)
      ? // Generated types mark max non-null; null means no limit.
        [{ kind: row.kind, used: row.used, max: (row.max as number | null) ?? null }]
      : [],
  )
}

/** Records a support visit (ADR-011). Needed before the super admin can see company people. */
export async function logSupportView(orgId: string, reason: string): Promise<void> {
  const { error } = await getSupabase().rpc('log_support_view', {
    p_org_id: orgId,
    p_reason: reason,
  })
  if (error) throw error
}

export class AddOrgUserError extends Error {
  constructor(readonly code: AddOrgUserErrorCode | 'network') {
    super(code)
  }
}

export async function addOrgUser(
  input: AddOrgUserInput,
): Promise<{ userId: string; invited: boolean }> {
  const result = await getSupabase().functions.invoke<{ userId: string; invited: boolean }>(
    'admin-add-org-user',
    { body: input },
  )
  const error: unknown = result.error
  const data = result.data
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body: unknown = await (error.context as Response).json().catch(() => null)
      const code =
        typeof body === 'object' && body !== null && 'error' in body
          ? (body.error as AddOrgUserErrorCode)
          : 'server_error'
      throw new AddOrgUserError(code)
    }
    throw new AddOrgUserError('network')
  }
  if (!data) throw new AddOrgUserError('server_error')
  return data
}

export async function setMemberRole(orgId: string, userId: string, role: OrgRole): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_org_member_role', {
    p_org_id: orgId,
    p_user_id: userId,
    p_role: role,
  })
  if (error) throw error
}

export async function setMemberStatus(
  orgId: string,
  userId: string,
  status: MemberStatus,
): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_org_member_status', {
    p_org_id: orgId,
    p_user_id: userId,
    p_status: status,
  })
  if (error) throw error
}
