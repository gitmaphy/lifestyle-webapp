import { PlaceholderPage } from '@/app/PlaceholderPage'
import { useCurrentOrg } from '@/features/auth/current-org'

export function ConsoleHomePage() {
  const org = useCurrentOrg()
  return (
    <PlaceholderPage
      title={`${org.name} console`}
      description="Bookings, facilities and memberships for your club will be managed here."
    />
  )
}
