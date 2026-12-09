import type { Database } from '@/lib/database.types'

export type OrgRole = Database['public']['Enums']['org_role']
export type OrgStatus = Database['public']['Enums']['org_status']

export type MyOrg = {
  orgId: string
  slug: string
  name: string
  status: OrgStatus
  timezone: string
  currency: string
  role: OrgRole
  enabledFeatures: string[]
}

/** Roles that use the company console. Everyone else uses the member app. */
export const CONSOLE_ROLES: readonly OrgRole[] = ['owner', 'admin', 'staff', 'coach']

export function isConsoleRole(role: OrgRole): boolean {
  switch (role) {
    case 'owner':
    case 'admin':
    case 'staff':
    case 'coach':
      return true
    case 'member':
      return false
  }
}

export function orgHomePath(org: Pick<MyOrg, 'slug' | 'role'>): string {
  return isConsoleRole(org.role) ? `/app/${org.slug}` : `/c/${org.slug}`
}

export type HomeInput = {
  isPlatformAdmin: boolean
  /** Current authenticator assurance level of the session. */
  aal: 'aal1' | 'aal2'
  orgs: readonly Pick<MyOrg, 'slug' | 'role'>[]
}

/**
 * Where a signed-in user lands (CLAUDE.md §4.2). UX only: RLS is the security boundary.
 * Super admins must complete MFA first.
 */
export function resolveHomePath({ isPlatformAdmin, aal, orgs }: HomeInput): string {
  if (isPlatformAdmin) {
    return aal === 'aal2' ? '/admin' : '/mfa'
  }
  const [only] = orgs
  if (orgs.length === 1 && only) {
    return orgHomePath(only)
  }
  if (orgs.length > 1) {
    return '/choose-company'
  }
  return '/no-access'
}

/**
 * Accepts only same-site absolute paths for post-login redirects, so a crafted
 * `?next=` link can't send someone to another website.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null
  if (!next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  // Reject control characters (header/URL smuggling).
  for (let i = 0; i < next.length; i++) {
    if (next.charCodeAt(i) < 0x20 || next.charCodeAt(i) === 0x7f) return null
  }
  return next
}
