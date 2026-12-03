import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import type { MyOrg } from './routing'

/**
 * Data access for auth (CLAUDE.md §4.3). Components never call Supabase directly.
 * Every function throws on error so TanStack Query / callers handle it in one place.
 */

export async function getSession(): Promise<Session | null> {
  const { data, error } = await getSupabase().auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): () => void {
  const { data } = getSupabase().auth.onAuthStateChange(callback)
  return () => {
    data.subscription.unsubscribe()
  }
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithPassword({ email, password })
  if (error) throw error
}

/** Signs out this device only; other devices of the same user stay signed in. */
export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut({ scope: 'local' })
  if (error) throw error
}

export async function sendPasswordReset(email: string): Promise<void> {
  const redirectTo = `${window.location.origin}/reset-password`
  const { error } = await getSupabase().auth.resetPasswordForEmail(email, { redirectTo })
  // Supabase answers the same for known and unknown emails. A rate limit (429) is also shown as
  // "sent" so nobody can probe accounts; network and other failures are reported so the user
  // knows to try again.
  if (error && error.status !== 429) throw error
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ password })
  if (error) throw error
}

export async function isPlatformAdmin(userId: string): Promise<boolean> {
  const { data, error } = await getSupabase()
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data !== null
}

export async function fetchMyOrgs(): Promise<MyOrg[]> {
  const { data, error } = await getSupabase().rpc('my_orgs')
  if (error) throw error
  return data.map((row) => ({
    orgId: row.org_id,
    slug: row.slug,
    name: row.name,
    status: row.status,
    timezone: row.timezone,
    currency: row.currency,
    role: row.role,
    enabledFeatures: row.enabled_features,
  }))
}

export type AssuranceLevel = { current: 'aal1' | 'aal2'; next: 'aal1' | 'aal2' }

export async function getAssuranceLevel(): Promise<AssuranceLevel> {
  const { data, error } = await getSupabase().auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) throw error
  return {
    current: data.currentLevel === 'aal2' ? 'aal2' : 'aal1',
    next: data.nextLevel === 'aal2' ? 'aal2' : 'aal1',
  }
}

export type TotpEnrolment = { factorId: string; qrCode: string; secret: string }

/** Starts TOTP set-up, first removing any half-finished (unverified) set-up. */
export async function startTotpEnrolment(): Promise<TotpEnrolment> {
  const mfa = getSupabase().auth.mfa
  const factors = await mfa.listFactors()
  if (factors.error) throw factors.error
  for (const factor of factors.data.all) {
    if (factor.factor_type === 'totp' && factor.status === 'unverified') {
      const removed = await mfa.unenroll({ factorId: factor.id })
      if (removed.error) throw removed.error
    }
  }
  const { data, error } = await mfa.enroll({ factorType: 'totp' })
  if (error) throw error
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
}

/** The verified TOTP factor, if the user already set one up. */
export async function getVerifiedTotpFactorId(): Promise<string | null> {
  const { data, error } = await getSupabase().auth.mfa.listFactors()
  if (error) throw error
  return data.totp[0]?.id ?? null
}

export async function verifyTotp(factorId: string, code: string): Promise<void> {
  const { error } = await getSupabase().auth.mfa.challengeAndVerify({ factorId, code })
  if (error) throw error
}
