import type { Session } from '@supabase/supabase-js'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { getSession, onAuthChange } from './api'
import { AuthContext, type AuthState } from './auth-context'
import { authKeys } from './query-keys'

/**
 * Tracks the Supabase session. The Supabase client stores and refreshes tokens; nothing here
 * persists tokens itself (CLAUDE.md §7.1). Signing out clears every cached query so no data
 * from the previous user stays in memory.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({ status: 'loading', session: null })

  useEffect(() => {
    let active = true

    getSession().then(
      (session) => {
        if (!active) return
        setState(
          session
            ? { status: 'signed-in', session }
            : { status: 'signed-out', session: null, reason: 'initial' },
        )
      },
      () => {
        if (active) setState({ status: 'signed-out', session: null, reason: 'initial' })
      },
    )

    const unsubscribe = onAuthChange((event, session: Session | null) => {
      if (!active) return
      if (event === 'SIGNED_OUT' || !session) {
        queryClient.clear()
        setState((previous) => ({
          status: 'signed-out',
          session: null,
          reason: previous.status === 'signed-in' ? 'ended' : 'initial',
        }))
        return
      }
      if (event === 'SIGNED_IN' || event === 'MFA_CHALLENGE_VERIFIED') {
        void queryClient.invalidateQueries({ queryKey: authKeys.all })
      }
      setState({ status: 'signed-in', session })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [queryClient])

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
