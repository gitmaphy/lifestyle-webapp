import { useQuery } from '@tanstack/react-query'
import { getBookingDay } from './api'

export const bookingKeys = {
  all: ['booking'] as const,
  day: (orgId: string, type: string, date: string) =>
    ['booking', 'day', orgId, type, date] as const,
}

/** The grid reloads every minute and when the tab regains focus, so taken slots show up. */
export function useBookingDay(orgId: string, facilityType: string, date: string, enabled = true) {
  return useQuery({
    queryKey: bookingKeys.day(orgId, facilityType, date),
    queryFn: () => getBookingDay(orgId, facilityType, date),
    enabled: enabled && facilityType !== '',
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })
}
