import { Outlet } from 'react-router'
import { SettingsLayout } from '@/components/ui/settings'
import { useCurrentOrg } from '@/features/auth/current-org'

/** Club settings with the grouped secondary nav (CLAUDE.md §6.8). */
export function ConsoleSettingsLayout() {
  const org = useCurrentOrg()
  const base = `/app/${org.slug}/settings`
  return (
    <SettingsLayout
      title="Settings"
      groups={[
        { label: 'Configuration', links: [{ to: base, label: 'General' }] },
        { label: 'People', links: [{ to: `${base}/staff`, label: 'Staff & roles' }] },
      ]}
    >
      <Outlet />
    </SettingsLayout>
  )
}
