import { Users } from 'lucide-react'
import { Panel, SettingsPage, SettingsSection } from '@/components/ui/settings'
import { EmptyState } from '@/components/ui/states'
import { usePageTitle } from '@/hooks/use-page-title'

/** Staff & roles (read-only list arrives with company settings; adding users is super-admin only). */
export function StaffSettingsPage() {
  usePageTitle('Staff & roles')
  return (
    <SettingsPage title="Staff & roles" subtitle="Who works at your club and what they can do.">
      <SettingsSection title="Team">
        <Panel>
          <EmptyState
            icon={<Users />}
            title="Team list coming soon"
            description="Your staff, coaches and their roles will be listed here. The platform team adds people to your club."
          />
        </Panel>
      </SettingsSection>
    </SettingsPage>
  )
}
