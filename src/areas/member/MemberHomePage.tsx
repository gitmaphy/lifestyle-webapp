import { CalendarDays } from 'lucide-react'
import { Link } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'

/** Member home: what a member needs first (CLAUDE.md §6.3). */
export function MemberHomePage() {
  const org = useCurrentOrg()
  const canBook = org.enabledFeatures.length > 0
  return (
    <AppPage title={org.name} subtitle="Book a court, join an open play or find a coach.">
      <Card>
        <CardHeader title="Your next booking" />
        <EmptyState
          icon={<CalendarDays />}
          title="No upcoming bookings"
          description="When you book a court, it will show here."
          action={
            canBook ? (
              <Button asChild>
                <Link to={`/c/${org.slug}/book`}>Book a court</Link>
              </Button>
            ) : undefined
          }
        />
      </Card>
    </AppPage>
  )
}
