import { Outlet } from 'react-router'
import { SettingsLayout } from '@/components/ui/settings'
import { useConsoleBasePath } from '@/features/support/support-context'

/** Club settings with the grouped secondary nav (CLAUDE.md §6.8). */
export function ConsoleSettingsLayout() {
  const base = `${useConsoleBasePath()}/settings`
  return (
    <SettingsLayout
      title="Settings"
      groups={[
        {
          label: 'Configuration',
          links: [
            { to: base, label: 'General' },
            { to: `${base}/booking`, label: 'Booking rules' },
          ],
        },
        { label: 'People', links: [{ to: `${base}/staff`, label: 'Staff & roles' }] },
      ]}
    >
      <Outlet />
    </SettingsLayout>
  )
}
