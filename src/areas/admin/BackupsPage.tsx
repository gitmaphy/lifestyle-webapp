import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Panel, PanelRow, SettingsPage, SettingsSection } from '@/components/ui/settings'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { BackupNowSection } from '@/features/backups/components/BackupNowSection'
import { DriveSection } from '@/features/backups/components/DriveSection'
import { HistorySection } from '@/features/backups/components/HistorySection'
import { ScheduleSection } from '@/features/backups/components/ScheduleSection'
import { useBackupSettings } from '@/features/backups/hooks'
import { useCompanies, useTimezones } from '@/features/companies/hooks'
import { usePageTitle } from '@/hooks/use-page-title'

/** Tells the super admin how Google's sign-in went, once, then tidies the address. */
function useDriveResult() {
  const [params, setParams] = useSearchParams()
  const result = params.get('drive')
  useEffect(() => {
    if (result === null) return
    if (result === 'connected') toast.success('Google Drive connected')
    else toast.error('Google Drive wasn’t connected. Try again, and use the same Google account.')
    setParams({}, { replace: true })
  }, [result, setParams])
}

function RestoreSection() {
  return (
    <SettingsSection
      title="Restore"
      description="Restoring replaces data, so it’s done by hand on a fresh project first, never from this page."
    >
      <Panel>
        <PanelRow label="Steps">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Create a fresh Supabase staging project and run the migrations.</li>
            <li>
              Run <code className="font-mono text-foreground">node scripts/restore-backup.mjs</code>{' '}
              with the backup file. It asks for the passphrase and writes{' '}
              <code className="font-mono text-foreground">restore.sql</code>.
            </li>
            <li>Run restore.sql on staging and check the clubs, bookings and payments.</li>
            <li>Only then run it on production. People then reset their passwords to sign in.</li>
          </ol>
        </PanelRow>
      </Panel>
    </SettingsSection>
  )
}

/** Super admin → Backups (session 026, ADR-029). */
export function BackupsPage() {
  usePageTitle('Backups')
  useDriveResult()
  const settings = useBackupSettings()
  const companies = useCompanies()
  const timezones = useTimezones()

  const loading = settings.isPending || companies.isPending || timezones.isPending
  const failed = settings.isError || companies.isError || timezones.isError

  return (
    <SettingsPage
      title="Backups"
      subtitle="Download a backup, save backups to Google Drive on a schedule, and see the history."
    >
      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : failed ? (
        <ErrorState
          message="Couldn’t load the backup settings."
          onRetry={() => {
            void settings.refetch()
            void companies.refetch()
            void timezones.refetch()
          }}
        />
      ) : (
        <>
          <BackupNowSection settings={settings.data} companies={companies.data} />
          <DriveSection settings={settings.data} />
          <ScheduleSection
            // Remount after a save so the form shows what the database stored.
            key={String(settings.data.driveConnected)}
            settings={settings.data}
            companies={companies.data}
            timezones={timezones.data}
          />
          <HistorySection />
          <RestoreSection />
        </>
      )}
    </SettingsPage>
  )
}
