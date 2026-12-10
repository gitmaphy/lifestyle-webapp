import { useCurrentOrg } from '@/features/auth/current-org'
import { useIsSupportView } from '@/features/support/support-context'

/** Owner, admin and front desk of an active club record payments (RPCs enforce it). */
export function useCanRecordPayments(): boolean {
  const org = useCurrentOrg()
  const support = useIsSupportView()
  return (
    !support &&
    org.status === 'active' &&
    (org.role === 'owner' || org.role === 'admin' || org.role === 'staff')
  )
}

/** Only owners and admins record refunds. */
export function useCanRefund(): boolean {
  const org = useCurrentOrg()
  const support = useIsSupportView()
  return !support && org.status === 'active' && (org.role === 'owner' || org.role === 'admin')
}
