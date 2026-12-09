import { useCurrentOrg } from '@/features/auth/current-org'
import { useIsSupportView } from '@/features/support/support-context'

/** Owners and admins of an active club edit settings; support view is always read-only. */
export function useCanEditSettings(): boolean {
  const org = useCurrentOrg()
  const support = useIsSupportView()
  return !support && org.status === 'active' && (org.role === 'owner' || org.role === 'admin')
}
