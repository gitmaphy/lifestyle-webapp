import { DataTable, type DataTableColumn } from '@/components/ui/data-table'
import { SettingsSection } from '@/components/ui/settings'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { runErrorLabel, type BackupRun } from '../api'
import { useBackupRuns } from '../hooks'

function size(bytes: number | null): string {
  if (bytes === null) return ''
  if (bytes < 1024 * 1024) return `${String(Math.max(1, Math.round(bytes / 1024)))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

const when = new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', timeStyle: 'short' })

const columns: DataTableColumn<BackupRun>[] = [
  {
    id: 'started',
    header: 'Started',
    cell: (r) => when.format(new Date(r.startedAt)),
    sortValue: (r) => r.startedAt,
  },
  { id: 'kind', header: 'How', cell: (r) => (r.kind === 'scheduled' ? 'Scheduled' : 'By hand') },
  {
    id: 'target',
    header: 'Where',
    cell: (r) => (r.target === 'drive' ? 'Google Drive' : 'Download'),
  },
  { id: 'scope', header: 'Companies', cell: (r) => r.orgName ?? 'All companies' },
  {
    id: 'status',
    header: 'Result',
    cell: (r) =>
      r.status === 'succeeded' ? (
        <span className="font-medium text-success">Done</span>
      ) : r.status === 'running' ? (
        <span className="text-muted-foreground">Running</span>
      ) : (
        <span className="font-medium text-danger">Failed: {runErrorLabel(r.error)}</span>
      ),
  },
  {
    id: 'file',
    header: 'File',
    cell: (r) => <span className="font-mono text-xs">{r.fileName ?? ''}</span>,
  },
  { id: 'size', header: 'Size', cell: (r) => size(r.sizeBytes), align: 'right' },
]

export function HistorySection() {
  const runs = useBackupRuns()
  return (
    <SettingsSection
      title="History"
      description="The last 50 backups, newest first. Times in your time zone."
    >
      {runs.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : runs.isError ? (
        <ErrorState
          message="Couldn’t load the backup history."
          onRetry={() => void runs.refetch()}
        />
      ) : (
        <DataTable
          caption="Backup history"
          columns={columns}
          rows={runs.data}
          rowKey={(r) => r.id}
          emptyTitle="No backups yet"
          emptyDescription="Make your first backup above."
        />
      )}
    </SettingsSection>
  )
}
