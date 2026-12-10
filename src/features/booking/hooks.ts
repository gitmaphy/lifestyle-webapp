import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import {
  cancelBooking,
  createBooking,
  getBookingDay,
  getMyBookings,
  subscribeAvailability,
  type BookingItem,
} from './api'

export const bookingKeys = {
  all: ['booking'] as const,
  days: (orgId: string) => ['booking', 'day', orgId] as const,
  day: (orgId: string, type: string, date: string) =>
    ['booking', 'day', orgId, type, date] as const,
  mine: (orgId: string) => ['booking', 'mine', orgId] as const,
}

/** The grid reloads on live changes (Realtime), every minute as a fallback, and on focus. */
export function useBookingDay(orgId: string, facilityType: string, date: string, enabled = true) {
  return useQuery({
    queryKey: bookingKeys.day(orgId, facilityType, date),
    queryFn: () => getBookingDay(orgId, facilityType, date),
    enabled: enabled && facilityType !== '',
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}

/** While mounted, any booking or block change at the club reloads the grids. */
export function useLiveAvailability(orgId: string) {
  const queryClient = useQueryClient()
  useEffect(
    () =>
      subscribeAvailability(orgId, () => {
        void queryClient.invalidateQueries({ queryKey: bookingKeys.days(orgId) })
      }),
    [orgId, queryClient],
  )
}

export function useCreateBooking(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (items: readonly BookingItem[]) => createBooking(orgId, items),
    onSettled: () => queryClient.invalidateQueries({ queryKey: bookingKeys.all }),
  })
}

export function useMyBookings(orgId: string) {
  return useQuery({
    queryKey: bookingKeys.mine(orgId),
    queryFn: () => getMyBookings(orgId),
  })
}

export function useCancelBooking() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (bookingId: string) => cancelBooking(bookingId),
    onSettled: () => queryClient.invalidateQueries({ queryKey: bookingKeys.all }),
  })
}
