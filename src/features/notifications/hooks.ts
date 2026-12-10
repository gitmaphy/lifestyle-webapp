import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { getMyNotifications, markNotificationsRead, subscribeNotifications } from './api'

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (orgId: string) => ['notifications', orgId] as const,
}

export function useNotifications(orgId: string) {
  return useQuery({
    queryKey: notificationKeys.list(orgId),
    queryFn: () => getMyNotifications(orgId),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}

/** Refetches as soon as the database announces a new notification for this person. */
export function useLiveNotifications(userId: string | null) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!userId) return undefined
    return subscribeNotifications(userId, () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
    })
  }, [userId, queryClient])
}

export function useMarkRead(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (ids?: readonly string[]) => markNotificationsRead(orgId, ids),
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationKeys.list(orgId) }),
  })
}
