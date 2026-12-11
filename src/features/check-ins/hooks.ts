import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { checkIn, getCheckInStatus, getTodayCheckIns } from './api'

export const checkInKeys = {
  all: (orgId: string) => ['check-ins', orgId] as const,
  status: (orgId: string, userId: string) => ['check-ins', orgId, 'status', userId] as const,
  today: (orgId: string) => ['check-ins', orgId, 'today'] as const,
}

export function useCheckInStatus(orgId: string, userId: string | null) {
  return useQuery({
    queryKey: checkInKeys.status(orgId, userId ?? ''),
    queryFn: () => getCheckInStatus(orgId, userId ?? ''),
    enabled: userId !== null,
  })
}

export function useTodayCheckIns(orgId: string) {
  return useQuery({ queryKey: checkInKeys.today(orgId), queryFn: () => getTodayCheckIns(orgId) })
}

export function useCheckIn(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => checkIn(orgId, userId),
    // Visits left change too.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: checkInKeys.all(orgId) }),
        queryClient.invalidateQueries({ queryKey: ['memberships', orgId] }),
      ]),
  })
}
