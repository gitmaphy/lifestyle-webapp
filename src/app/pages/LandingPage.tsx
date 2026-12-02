import { Link } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'

export function LandingPage() {
  return (
    <PlaceholderPage
      title="Lifestyle Club"
      description="Book courts, classes and coaches at your club."
    >
      <div>
        <Button asChild>
          <Link to="/login">Sign in</Link>
        </Button>
      </div>
    </PlaceholderPage>
  )
}
