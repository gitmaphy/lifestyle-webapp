import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AddOrgUserInput } from '../../../supabase/functions/_shared/add-org-user'
import {
  addOrgUser,
  getOrgLimits,
  getOrgUsage,
  listOrgUsers,
  logSupportView,
  setMemberRole,
  setMemberStatus,
  type MemberStatus,
  type OrgRole,
} from './api'

export const orgUserKeys = {
  all: ['org-users'] as const,
  list: (orgId: string) => ['org-users', orgId, 'list'] as const,
  usage: (orgId: string) => ['org-users', orgId, 'usage'] as const,
  limits: (orgId: string) => ['org-users', orgId, 'limits'] as const,
  visit: (orgId: string) => ['org-users', orgId, 'support-visit'] as const,
}

/**
 * Logs a support visit when the page opens (ADR-011) and renews it every 20 minutes while the
 * page stays open, because a visit grants access for 30 minutes. The database skips repeats
 * within 5 minutes, so remounts don't flood the audit log.
 */
export function useSupportVisit(orgId: string, reason: string, enabled = true) {
  return useQuery({
    queryKey: orgUserKeys.visit(orgId),
    queryFn: async () => {
      await logSupportView(orgId, reason)
      return true
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    refetchInterval: 20 * 60 * 1000,
    refetchIntervalInBackground: true,
    gcTime: 0,
    retry: false,
  })
}

export function useOrgUsers(orgId: string, enabled = true) {
  return useQuery({
    queryKey: orgUserKeys.list(orgId),
    queryFn: () => listOrgUsers(orgId),
    enabled,
  })
}

export function useOrgUsage(orgId: string, enabled = true) {
  return useQuery({
    queryKey: orgUserKeys.usage(orgId),
    queryFn: () => getOrgUsage(orgId),
    enabled,
  })
}

export function useOrgLimits(orgId: string, enabled = true) {
  return useQuery({
    queryKey: orgUserKeys.limits(orgId),
    queryFn: () => getOrgLimits(orgId),
    enabled,
  })
}

function useInvalidateOrg(orgId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orgUserKeys.list(orgId) }),
      queryClient.invalidateQueries({ queryKey: orgUserKeys.usage(orgId) }),
      queryClient.invalidateQueries({ queryKey: orgUserKeys.limits(orgId) }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'companies'] }),
    ])
}

/** Not optimistic: the list reloads from the database after each change. */
export function useAddOrgUser(orgId: string) {
  const invalidate = useInvalidateOrg(orgId)
  return useMutation({
    mutationFn: (input: AddOrgUserInput) => addOrgUser(input),
    onSuccess: invalidate,
  })
}

export function useSetMemberRole(orgId: string) {
  const invalidate = useInvalidateOrg(orgId)
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: OrgRole }) =>
      setMemberRole(orgId, userId, role),
    onSuccess: invalidate,
  })
}

export function useSetMemberStatus(orgId: string) {
  const invalidate = useInvalidateOrg(orgId)
  return useMutation({
    mutationFn: ({ userId, status }: { userId: string; status: MemberStatus }) =>
      setMemberStatus(orgId, userId, status),
    onSuccess: invalidate,
  })
}
