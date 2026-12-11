import type { Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

type Functions = Database['public']['Functions']
export type CompanyStatus = Database['public']['Enums']['org_status']

export type Company = {
  id: string
  slug: string
  name: string
  status: CompanyStatus
  paidUntil: string | null
  timezone: string
  currency: string
  /** null = no limit. */
  maxUsers: number | null
  usersUsed: number
  /** Limits set by the super admin (ADR-031); null = no limit. */
  maxCoaches: number | null
  coachesUsed: number
  maxCourts: number | null
  courtsUsed: number
  maxLessonTypes: number | null
  lessonTypesUsed: number
  enabledFeatures: string[]
  /** Edit-conflict token: changes whenever the company or its features change. */
  version: string
}

export type CompanyInput = {
  /** null creates a new company. */
  id: string | null
  name: string
  slug: string
  timezone: string
  currency: string
  maxUsers: number | null
  maxCoaches: number | null
  maxCourts: number | null
  maxLessonTypes: number | null
  features: string[]
  /** The version the form was loaded from; the save is refused if the company changed since. */
  expectedVersion: string | null
}

/**
 * Data access for super admin company management (CLAUDE.md §4.3). Every call goes through a
 * security definer RPC that re-checks the super admin in the database.
 */
export async function listCompanies(): Promise<Company[]> {
  const { data, error } = await getSupabase().rpc('admin_list_companies')
  if (error) throw error
  // Generated types mark every returned column as non-null; max_users and paid_until can be null.
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: row.status,
    paidUntil: (row.paid_until as string | null) ?? null,
    timezone: row.timezone,
    currency: row.currency,
    maxUsers: (row.max_users as number | null) ?? null,
    usersUsed: row.users_used,
    maxCoaches: (row.max_coaches as number | null) ?? null,
    coachesUsed: row.coaches_used,
    maxCourts: (row.max_courts as number | null) ?? null,
    courtsUsed: row.courts_used,
    maxLessonTypes: (row.max_lesson_types as number | null) ?? null,
    lessonTypesUsed: row.lesson_types_used,
    enabledFeatures: row.enabled_features,
    version: row.version,
  }))
}

/** Time zones the database accepts, so the form never offers one it would reject. */
export async function listTimezones(): Promise<string[]> {
  const { data, error } = await getSupabase().rpc('admin_list_timezones')
  if (error) throw error
  return data
}

type UpsertArgs = Omit<
  Functions['admin_upsert_company']['Args'],
  | 'p_org_id'
  | 'p_max_users'
  | 'p_expected_version'
  | 'p_max_coaches'
  | 'p_max_courts'
  | 'p_max_lesson_types'
> & {
  p_org_id: string | null
  p_max_users: number | null
  p_expected_version: string | null
  p_max_coaches: number | null
  p_max_courts: number | null
  p_max_lesson_types: number | null
}

export async function upsertCompany(input: CompanyInput): Promise<string> {
  const args: UpsertArgs = {
    p_org_id: input.id,
    p_name: input.name,
    p_slug: input.slug,
    p_timezone: input.timezone,
    p_currency: input.currency,
    p_max_users: input.maxUsers,
    p_features: input.features,
    p_expected_version: input.expectedVersion,
    p_max_coaches: input.maxCoaches,
    p_max_courts: input.maxCourts,
    p_max_lesson_types: input.maxLessonTypes,
  }
  // The generator can't express nullable arguments; the function accepts null for these
  // (null id = create, null limits = no limit, null version = no conflict check).
  const { data, error } = await getSupabase().rpc(
    'admin_upsert_company',
    args as Functions['admin_upsert_company']['Args'],
  )
  if (error) throw error
  return data
}

export async function setCompanyStatus(id: string, status: CompanyStatus): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_org_status', {
    p_org_id: id,
    p_status: status,
  })
  if (error) throw error
}

export type CompanyErrorField =
  'slug' | 'timezone' | 'maxUsers' | 'maxCoaches' | 'maxCourts' | 'maxLessonTypes' | 'name'

/** Turns a database error into a message for the form, never showing raw details. */
export function describeCompanyError(error: unknown): {
  field?: CompanyErrorField
  message: string
} {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  const text =
    typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : ''
  switch (code) {
    case '23505':
      return { field: 'slug', message: 'Another company already uses this web address.' }
    case '42501':
      return {
        message:
          'You don’t have permission to do this. Sign in again with two-step sign-in, then try again.',
      }
    case '40001':
      return {
        message:
          'Someone else changed this company while you were editing. Close this panel and open it again to see the latest details.',
      }
    case 'P0002':
      return { message: 'This company no longer exists. Refresh the list.' }
    case '22023':
      if (text.toLowerCase().includes('timezone') || text.toLowerCase().includes('time zone'))
        return { field: 'timezone', message: 'Choose a valid time zone.' }
      return { message: 'Some details weren’t accepted. Check the form and try again.' }
    case '23514':
      if (text.includes('max_users')) return { field: 'maxUsers', message: 'Enter 1 or more.' }
      if (text.includes('max_coaches')) return { field: 'maxCoaches', message: 'Enter 1 or more.' }
      if (text.includes('max_courts')) return { field: 'maxCourts', message: 'Enter 1 or more.' }
      if (text.includes('max_lesson_types'))
        return { field: 'maxLessonTypes', message: 'Enter 1 or more.' }
      if (text.includes('slug'))
        return { field: 'slug', message: 'Use lowercase letters, numbers or hyphens.' }
      return { message: 'Some details weren’t accepted. Check the form and try again.' }
    default:
      return { message: 'Couldn’t save the company. Check your connection and try again.' }
  }
}
