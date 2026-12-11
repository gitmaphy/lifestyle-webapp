import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  assignMembership,
  changeMembership,
  getMemberships,
  getMyEntitlements,
  listMembers,
  listPlans,
  savePlan,
  setPlanActive,
  type MembershipAction,
  type PlanInput,
} from './api'

export const membershipKeys = {
  all: (orgId: string) => ['memberships', orgId] as const,
  plans: (orgId: string) => ['memberships', orgId, 'plans'] as const,
  members: (orgId: string) => ['memberships', orgId, 'members'] as const,
  of: (orgId: string, userId: string) => ['memberships', orgId, 'of', userId] as const,
  mine: (orgId: string) => ['memberships', orgId, 'mine'] as const,
}

export function usePlans(orgId: string) {
  return useQuery({ queryKey: membershipKeys.plans(orgId), queryFn: () => listPlans(orgId) })
}

export function useMyEntitlements(orgId: string) {
  return useQuery({ queryKey: membershipKeys.mine(orgId), queryFn: () => getMyEntitlements(orgId) })
}

export function useMembers(orgId: string) {
  return useQuery({ queryKey: membershipKeys.members(orgId), queryFn: () => listMembers(orgId) })
}

export function useMemberships(orgId: string, userId: string | null) {
  return useQuery({
    queryKey: membershipKeys.of(orgId, userId ?? ''),
    queryFn: () => getMemberships(orgId, userId ?? ''),
    enabled: userId !== null,
  })
}

function useInvalidate(orgId: string) {
  const queryClient = useQueryClient()
  // Prices in the booking grid depend on memberships too.
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: membershipKeys.all(orgId) }),
      queryClient.invalidateQueries({ queryKey: ['booking'] }),
    ])
}

export function useSavePlan(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (v: { input: PlanInput; id?: string }) => savePlan(orgId, v.input, v.id),
    onSettled: invalidate,
  })
}

export function useSetPlanActive(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (v: { id: string; active: boolean }) => setPlanActive(v.id, v.active),
    onSettled: invalidate,
  })
}

export function useAssignMembership(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (v: { userId: string; planId: string; startsOn: string }) =>
      assignMembership(orgId, v.userId, v.planId, v.startsOn),
    onSettled: invalidate,
  })
}

export function useChangeMembership(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (v: { id: string; action: MembershipAction }) => changeMembership(v.id, v.action),
    onSettled: invalidate,
  })
}
