import { SettingsPage } from '@/components/ui/settings'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { useCurrentOrg } from '@/features/auth/current-org'
import { BookingRulesPanel } from '@/features/org-settings/components/BookingRulesPanel'
import { useOrgSettings } from '@/features/org-settings/hooks'
import { useCanEditSettings } from '@/features/org-settings/permissions'
import { usePageTitle } from '@/hooks/use-page-title'

/** Club settings → Booking rules (advance window, cut-off, daily limit, hold, multi-day). */
export function BookingRulesSettingsPage() {
  usePageTitle('Booking rules')
  const org = useCurrentOrg()
  const settings = useOrgSettings(org.orgId)
  const canEdit = useCanEditSettings()
  return (
    <SettingsPage title="Booking rules" subtitle="When and how much your members can book.">
      {settings.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : settings.isError ? (
        <ErrorState
          message="Couldn’t load your booking rules."
          onRetry={() => void settings.refetch()}
        />
      ) : (
        <BookingRulesPanel orgId={org.orgId} settings={settings.data} canEdit={canEdit} />
      )}
    </SettingsPage>
  )
}
