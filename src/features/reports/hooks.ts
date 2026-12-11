import { useQuery } from '@tanstack/react-query'
import { getCourts, getMembershipReport, getRevenue, getToday } from './api'

export const reportKeys = {
  all: (orgId: string) => ['reports', orgId] as const,
}

export function useTodayReport(orgId: string, enabled = true) {
  return useQuery({
    queryKey: [...reportKeys.all(orgId), 'today'],
    queryFn: () => getToday(orgId),
    enabled,
  })
}

export function useCourtReport(orgId: string, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: [...reportKeys.all(orgId), 'courts', from, to],
    queryFn: () => getCourts(orgId, from, to),
    enabled,
  })
}

export function useRevenueReport(orgId: string, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: [...reportKeys.all(orgId), 'revenue', from, to],
    queryFn: () => getRevenue(orgId, from, to),
    enabled,
  })
}

export function useMembershipReport(orgId: string, from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: [...reportKeys.all(orgId), 'memberships', from, to],
    queryFn: () => getMembershipReport(orgId, from, to),
    enabled,
  })
}
