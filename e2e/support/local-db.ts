import { execFileSync } from 'node:child_process'

const CONTAINER = 'supabase_db_lifestyle-webapp'

export const SEED_USERS = {
  superAdmin: '10000000-0000-0000-0000-000000000001',
  ops: '10000000-0000-0000-0000-000000000007',
  e2eOwner: '10000000-0000-0000-0000-000000000008',
  e2eMember: '10000000-0000-0000-0000-000000000009',
  e2eCoach: '10000000-0000-0000-0000-000000000010',
} as const

type SeedUserId = (typeof SEED_USERS)[keyof typeof SEED_USERS]

/** Runs SQL as postgres in this project's local database container. Local stack only. */
function psql(sql: string): void {
  execFileSync(
    'docker',
    ['exec', CONTAINER, 'psql', '-U', 'postgres', '-q', '-v', 'ON_ERROR_STOP=1', '-c', sql],
    {
      stdio: 'pipe',
    },
  )
}

/** True when this project's local database container is running. */
export function localDbAvailable(): boolean {
  try {
    psql('select 1')
    return true
  } catch {
    return false
  }
}

/**
 * Clears a seeded super admin's MFA factors so the set-up flow can run.
 * Returns false when this project's local database container is not running.
 */
export function resetSuperAdminMfa(userId: SeedUserId = SEED_USERS.superAdmin): boolean {
  try {
    psql(`delete from auth.mfa_factors where user_id = '${userId}'`)
    return true
  } catch {
    return false
  }
}

const SLUG = /^[a-z0-9-]{3,48}$/

/**
 * Removes seeded test users from every company (left over from an earlier, interrupted run), so
 * the super admin can add them again through the app.
 */
export function removeSeedUserMemberships(...userIds: SeedUserId[]): void {
  const ids = userIds.map((id) => `'${id}'`).join(', ')
  psql(`delete from public.org_members where user_id in (${ids})`)
}

/** Deletes auth accounts the E2E invited (only addresses under e2e-invite-*@example.test). */
export function deleteInvitedUsers(): void {
  psql(`delete from auth.users where email like 'e2e-invite-%@example.test'`)
}

/** Number of support visits recorded in the audit log for the company with this web address. */
export function supportVisitsFor(slug: string): number {
  if (!SLUG.test(slug)) throw new Error('unexpected slug')
  const out = execFileSync(
    'docker',
    [
      'exec',
      CONTAINER,
      'psql',
      '-U',
      'postgres',
      '-tA',
      '-c',
      `select count(*) from public.audit_log a join public.organizations o on o.id = a.org_id
       where o.slug = '${slug}' and a.action = 'support_view'`,
    ],
    { stdio: 'pipe', encoding: 'utf8' },
  )
  return Number(out.trim())
}

/** Removes a company an E2E run created (its audit rows stay: the log is append-only). */
export function deleteCompany(slug: string): void {
  if (!SLUG.test(slug)) throw new Error('unexpected slug')
  psql(`delete from public.organizations where slug = '${slug}'`)
}
