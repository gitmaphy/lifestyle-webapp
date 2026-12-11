import { AppPage } from '@/components/layout/page'
import { AuditLogView } from '@/features/audit/components/AuditLogView'
import { usePlatformOverview } from '@/features/platform/hooks'

/** Super admin: every company's audit trail. Times in the viewer's own time zone. */
export function AdminAuditLogPage() {
  const overview = usePlatformOverview()
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return (
    <AppPage title="Audit log" subtitle="Every recorded change and support visit, newest first.">
      <AuditLogView
        timeZone={timeZone}
        companies={(overview.data ?? []).map((c) => ({ id: c.orgId, name: c.name }))}
      />
    </AppPage>
  )
}
