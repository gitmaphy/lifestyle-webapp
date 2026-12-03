import { PlaceholderPage } from '@/app/PlaceholderPage'
import { useCurrentOrg } from '@/features/auth/current-org'

export function MemberHomePage() {
  const org = useCurrentOrg()
  return (
    <PlaceholderPage
      title={org.name}
      description="Book a court, join an open play or find a coach."
    />
  )
}
