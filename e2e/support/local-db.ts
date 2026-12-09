import { execFileSync } from 'node:child_process'

const CONTAINER = 'supabase_db_lifestyle-webapp'

/**
 * Local stack only: clears the seeded super admin's MFA factors so the set-up flow can run.
 * Returns false when this project's local database container is not running.
 */
export function resetSuperAdminMfa(): boolean {
  try {
    execFileSync(
      'docker',
      [
        'exec',
        CONTAINER,
        'psql',
        '-U',
        'postgres',
        '-q',
        '-c',
        "delete from auth.mfa_factors where user_id = '10000000-0000-0000-0000-000000000001'",
      ],
      { stdio: 'pipe' },
    )
    return true
  } catch {
    return false
  }
}
