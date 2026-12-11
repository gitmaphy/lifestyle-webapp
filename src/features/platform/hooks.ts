import { useQuery } from '@tanstack/react-query'
import { getPlatformOverview } from './api'

export function usePlatformOverview() {
  return useQuery({ queryKey: ['platform-overview'], queryFn: getPlatformOverview })
}
