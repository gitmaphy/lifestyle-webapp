import { Construction, EyeOff } from 'lucide-react'
import { useParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'

/**
 * Placeholder page for one lifestyle feature (gym, tennis, …) until facilities arrive in
 * session 009. A feature the super admin hasn't turned on for this club is not shown (ADR-005);
 * RLS blocks its data regardless of this page.
 */
export function FacilityFeaturePage() {
  const org = useCurrentOrg()
  const { facilityType = '' } = useParams()
  const types = useFacilityTypes()
  const enabled = org.enabledFeatures.includes(facilityType)

  if (!enabled) {
    return (
      <AppPage title="Feature not available">
        <Card>
          <EmptyState
            icon={<EyeOff />}
            title="This feature isn’t turned on for your club"
            description="Contact the platform team if your club needs it."
          />
        </Card>
      </AppPage>
    )
  }

  return (
    <AppPage title={facilityTypeName(types.data, facilityType)}>
      <Card>
        <EmptyState
          icon={<Construction />}
          title="Not available yet"
          description="Courts, opening hours and prices for this feature will be managed here."
        />
      </Card>
    </AppPage>
  )
}
