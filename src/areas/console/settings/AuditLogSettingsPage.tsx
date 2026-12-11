import { SettingsPage } from '@/components/ui/settings'
import { useCurrentOrg } from '@/features/auth/current-org'
import { AuditLogView } from '@/features/audit/components/AuditLogView'
import { usePageTitle } from '@/hooks/use-page-title'

/** Club owners and admins: their own club's audit trail (RLS keeps it to this club). */
export function AuditLogSettingsPage() {
  const org = useCurrentOrg()
  usePageTitle('Audit log')
  return (
    <SettingsPage title="Audit log" subtitle="Changes made at your club, newest first (club time).">
      <AuditLogView timeZone={org.timezone} orgId={org.orgId} />
    </SettingsPage>
  )
}
