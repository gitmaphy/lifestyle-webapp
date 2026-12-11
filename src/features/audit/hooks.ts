import { useInfiniteQuery } from '@tanstack/react-query'
import { AUDIT_PAGE, getAuditLog, type AuditFilters } from './api'

export function useAuditLog(filters: AuditFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: [
      'audit-log',
      filters.orgId ?? '',
      filters.entity ?? '',
      filters.action ?? '',
      filters.since?.toISOString() ?? '',
      filters.until?.toISOString() ?? '',
    ],
    queryFn: ({ pageParam }) => getAuditLog(filters, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.length < AUDIT_PAGE ? undefined : last.at(-1)?.id),
    enabled,
  })
}
