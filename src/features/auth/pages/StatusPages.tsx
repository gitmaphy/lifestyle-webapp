import { Link } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'
import { authCopy } from '../copy'

export function NoAccessPage() {
  return (
    <PlaceholderPage title={authCopy.noAccess.title} description={authCopy.noAccess.description} />
  )
}

export function NotMemberPage() {
  return (
    <PlaceholderPage title={authCopy.notMember.title} description={authCopy.notMember.description}>
      <div>
        <Button asChild variant="outline">
          <Link to="/start">{authCopy.notMember.back}</Link>
        </Button>
      </div>
    </PlaceholderPage>
  )
}

/** Neutral page for suspended companies: no billing details are shown (CLAUDE.md §2.6). */
export function UnavailablePage() {
  return (
    <PlaceholderPage
      title={authCopy.unavailable.title}
      description={authCopy.unavailable.description}
    />
  )
}
