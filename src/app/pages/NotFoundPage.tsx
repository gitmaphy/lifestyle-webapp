import { Link } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <PlaceholderPage
      title="Page not found"
      description="We couldn't find that page. Check the address or go back to the start."
    >
      <div>
        <Button asChild variant="outline">
          <Link to="/">Go to the start page</Link>
        </Button>
      </div>
    </PlaceholderPage>
  )
}
