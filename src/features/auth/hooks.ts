import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchMyOrgs,
  getAssuranceLevel,
  getVerifiedTotpFactorId,
  isPlatformAdmin,
  signOut,
  startTotpEnrolment,
  verifyTotp,
} from './api'
import { useSession } from './auth-context'
import { authKeys, mfaEnrolmentKey } from './query-keys'

export function useMyOrgs() {
  const userId = useSession().user.id
  return useQuery({ queryKey: authKeys.myOrgs(userId), queryFn: fetchMyOrgs })
}

export function useIsPlatformAdmin() {
  const userId = useSession().user.id
  return useQuery({
    queryKey: authKeys.platformAdmin(userId),
    queryFn: () => isPlatformAdmin(userId),
  })
}

/**
 * Keyed by user only, so a background token refresh never resets guards to "loading".
 * AuthProvider refreshes it after sign-in and MFA verification.
 */
export function useAssuranceLevel() {
  const userId = useSession().user.id
  return useQuery({ queryKey: authKeys.aal(userId), queryFn: getAssuranceLevel })
}

export function useVerifiedTotpFactor() {
  const userId = useSession().user.id
  return useQuery({ queryKey: authKeys.totpFactor(userId), queryFn: getVerifiedTotpFactorId })
}

export function useStartTotpEnrolment(enabled: boolean) {
  const userId = useSession().user.id
  return useQuery({
    queryKey: mfaEnrolmentKey(userId),
    queryFn: startTotpEnrolment,
    enabled,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  })
}

export function useVerifyTotp() {
  const queryClient = useQueryClient()
  const userId = useSession().user.id
  return useMutation({
    mutationFn: ({ factorId, code }: { factorId: string; code: string }) =>
      verifyTotp(factorId, code),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: mfaEnrolmentKey(userId) })
      await queryClient.invalidateQueries({ queryKey: authKeys.all })
    },
  })
}

export function useSignOut() {
  return useMutation({ mutationFn: signOut })
}
