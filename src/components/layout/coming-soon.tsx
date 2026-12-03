import { Construction } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/states'
import { AppPage } from './page'

/** Section page that exists in the navigation but isn't built yet. */
export function ComingSoonPage({ title, description }: { title: string; description: string }) {
  return (
    <AppPage title={title}>
      <Card>
        <EmptyState icon={<Construction />} title="Not available yet" description={description} />
      </Card>
    </AppPage>
  )
}
