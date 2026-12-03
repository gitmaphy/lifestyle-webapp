import { CalendarDays } from 'lucide-react'
import { AppPage } from '@/components/layout/page'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'

export function ConsoleHomePage() {
  const org = useCurrentOrg()
  return (
    <AppPage title={`${org.name} console`} subtitle="Today at your club.">
      <Card>
        <CardHeader title="Bookings today" />
        <EmptyState
          icon={<CalendarDays />}
          title="No bookings to show yet"
          description="Bookings, court use and check-ins will appear here once your courts are set up."
        />
      </Card>
    </AppPage>
  )
}
