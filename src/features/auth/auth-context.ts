import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export type AuthState =
  | { status: 'loading'; session: null }
  /**
   * `ended`: the user was signed in during this visit and then signed out. Guards must not
   * remember the last page as a deep link, or the next person on a shared device would be
   * sent there.
   */
  | { status: 'signed-out'; session: null; reason: 'initial' | 'ended' }
  | { status: 'signed-in'; session: Session }

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return value
}

/** The signed-in session. Only call below <RequireAuth>. */
export function useSession(): Session {
  const auth = useAuth()
  if (auth.status !== 'signed-in') {
    throw new Error('useSession must be used below <RequireAuth>')
  }
  return auth.session
}
