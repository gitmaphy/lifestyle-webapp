import { useCurrentOrg } from '@/features/auth/current-org'
import { useIsSupportView } from '@/features/support/support-context'

/**
 * Owners and admins of an active club manage facilities, courts and blocks. Front desk and
 * coaches read; the support view is always read-only. RLS enforces the same rule.
 */
export function useCanManageFacilities(): boolean {
  const org = useCurrentOrg()
  const support = useIsSupportView()
  return !support && org.status === 'active' && (org.role === 'owner' || org.role === 'admin')
}
