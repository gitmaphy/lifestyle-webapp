import { EyeOff } from 'lucide-react'
import { AppPage } from '@/components/layout/page'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'

/** Shown for a feature the super admin hasn't turned on (ADR-005). RLS hides its data anyway. */
export function FeatureUnavailable() {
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
