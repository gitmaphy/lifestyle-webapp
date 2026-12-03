import { Building2 } from 'lucide-react'
import { AppPage } from '@/components/layout/page'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'

export function AdminHomePage() {
  return (
    <AppPage
      title="Super admin console"
      subtitle="Companies, features and users across the platform."
    >
      <Card>
        <CardHeader title="Companies" />
        <EmptyState
          icon={<Building2 />}
          title="No company figures yet"
          description="Company counts, users and bookings across the platform will show here once company management is built."
        />
      </Card>
    </AppPage>
  )
}
