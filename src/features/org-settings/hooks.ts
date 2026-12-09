import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authKeys } from '@/features/auth/query-keys'
import {
  getOrgSettings,
  updateBookingRules,
  updateBranding,
  type BookingRulesInput,
  type BrandingInput,
} from './api'

export const orgSettingsKeys = {
  detail: (orgId: string) => ['org-settings', orgId] as const,
}

export function useOrgSettings(orgId: string) {
  return useQuery({ queryKey: orgSettingsKeys.detail(orgId), queryFn: () => getOrgSettings(orgId) })
}

/** Saves branding, then reloads settings and the club list (the name lives there). */
export function useUpdateBranding(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BrandingInput) => updateBranding(orgId, input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: orgSettingsKeys.detail(orgId) }),
        queryClient.invalidateQueries({ queryKey: authKeys.all }),
      ]),
  })
}

export function useUpdateBookingRules(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BookingRulesInput) => updateBookingRules(orgId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orgSettingsKeys.detail(orgId) }),
  })
}
