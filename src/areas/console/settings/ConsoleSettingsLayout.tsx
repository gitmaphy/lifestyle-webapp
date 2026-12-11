import { Outlet } from 'react-router'
import { SettingsLayout } from '@/components/ui/settings'
import { useCurrentOrg } from '@/features/auth/current-org'
import { useConsoleBasePath } from '@/features/support/support-context'

/** Club settings with the grouped secondary nav (CLAUDE.md §6.8). */
export function ConsoleSettingsLayout() {
  const base = `${useConsoleBasePath()}/settings`
  const { role } = useCurrentOrg()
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
        // The audit trail is for owners and admins (RLS shows nobody else any rows).
        ...(role === 'owner' || role === 'admin'
          ? [{ label: 'Security', links: [{ to: `${base}/audit-log`, label: 'Audit log' }] }]
          : []),
      ]}
    >
      <Outlet />
    </SettingsLayout>
  )
}
