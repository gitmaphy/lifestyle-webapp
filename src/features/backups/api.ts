import { FunctionsHttpError } from '@supabase/supabase-js'
import { getSupabase } from '@/lib/supabase'
import { parseClientEnv } from '@/lib/env'

/**
 * Backups (session 026, ADR-029). Super admin only; every call is re-checked in the database
 * (MFA included). Secrets are write-only: the page learns only whether they are set.
 */
export type BackupSettings = {
  scheduleEnabled: boolean
  frequency: 'daily' | 'weekly'
  weekday: number
  /** "HH:MM". */
  time: string
  timezone: string
  keepCount: number
  scopeOrgId: string | null
  perCompanyFiles: boolean
  folderName: string
  googleClientId: string | null
  driveConnected: boolean
  runUrl: string | null
  hasPassphrase: boolean
  hasClientSecret: boolean
  /** The connected Google account, when Google told us. */
  driveAccountEmail: string | null
  /** Set after the first backup to Drive. */
  driveFolderId: string | null
}

export type BackupRun = {
  id: string
  startedAt: string
  finishedAt: string | null
  kind: 'manual' | 'scheduled'
  target: 'download' | 'drive'
  orgName: string | null
  status: 'running' | 'succeeded' | 'failed'
  fileName: string | null
  sizeBytes: number | null
  rowCount: number | null
  error: string | null
}

function functionsUrl(): string {
  return `${parseClientEnv(import.meta.env).VITE_SUPABASE_URL}/functions/v1`
}

/** Paste into Google Cloud → Credentials → Authorised redirect URIs. */
export function driveRedirectUri(): string {
  return `${functionsUrl()}/google-drive-callback`
}

/** Default address pg_cron calls for scheduled backups. */
export function defaultRunUrl(): string {
  return `${functionsUrl()}/backup-run`
}

export async function getBackupSettings(): Promise<BackupSettings> {
  const { data, error } = await getSupabase().rpc('admin_get_backup_settings')
  if (error) throw error
  const [r] = data
  if (!r) throw new Error('Backup settings not found')
  return {
    scheduleEnabled: r.schedule_enabled,
    frequency: r.frequency === 'weekly' ? 'weekly' : 'daily',
    weekday: r.weekday,
    time: r.time_of_day.slice(0, 5),
    timezone: r.timezone,
    keepCount: r.keep_count,
    scopeOrgId: r.scope_org_id,
    perCompanyFiles: r.per_company_files,
    folderName: r.folder_name,
    googleClientId: r.google_client_id,
    driveConnected: r.drive_connected,
    runUrl: r.run_url,
    hasPassphrase: r.has_passphrase,
    hasClientSecret: r.has_client_secret,
    driveAccountEmail: r.drive_account_email,
    driveFolderId: r.drive_folder_id,
  }
}

export async function listBackupRuns(): Promise<BackupRun[]> {
  const { data, error } = await getSupabase()
    .from('backup_runs')
    .select(
      'id, started_at, finished_at, kind, target, status, file_name, size_bytes, row_count, error, organizations(name)',
    )
    .order('started_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data.map((r) => ({
    id: r.id,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    kind: r.kind === 'scheduled' ? 'scheduled' : 'manual',
    target: r.target === 'drive' ? 'drive' : 'download',
    orgName: r.organizations?.name ?? null,
    status: r.status === 'running' || r.status === 'failed' ? r.status : 'succeeded',
    fileName: r.file_name,
    sizeBytes: r.size_bytes,
    rowCount: r.row_count,
    error: r.error,
  }))
}

export async function setBackupSecret(
  name: 'backup_passphrase' | 'google_client_secret',
  value: string,
): Promise<void> {
  const { error } = await getSupabase().rpc('admin_set_backup_secret', {
    p_name: name,
    p_value: value,
  })
  if (error) throw error
}

export type DriveSettingsInput = { clientId: string; folderName: string; perCompanyFiles: boolean }

export async function saveDriveSettings(input: DriveSettingsInput): Promise<void> {
  const { error } = await getSupabase().rpc('admin_save_drive_settings', {
    p_client_id: input.clientId,
    p_folder_name: input.folderName,
    p_per_company: input.perCompanyFiles,
  })
  if (error) throw error
}

export type ScheduleInput = {
  enabled: boolean
  frequency: 'daily' | 'weekly'
  weekday: number
  time: string
  timezone: string
  keepCount: number
  scopeOrgId: string | null
  runUrl: string
}

export async function saveSchedule(input: ScheduleInput): Promise<void> {
  const { error } = await getSupabase().rpc('admin_save_backup_schedule', {
    p_enabled: input.enabled,
    p_frequency: input.frequency,
    p_weekday: input.weekday,
    p_time: input.time,
    p_timezone: input.timezone,
    p_keep: input.keepCount,
    p_run_url: input.runUrl,
    // Left out = all companies.
    ...(input.scopeOrgId ? { p_scope_org_id: input.scopeOrgId } : {}),
  })
  if (error) throw error
}

export async function disconnectDrive(): Promise<void> {
  const { error } = await getSupabase().rpc('admin_disconnect_drive')
  if (error) throw error
}

export type BackupErrorCode =
  | 'not_signed_in'
  | 'forbidden'
  | 'invalid_input'
  | 'no_passphrase'
  | 'drive_not_connected'
  | 'drive_not_set_up'
  | 'unknown_company'
  | 'backup_failed'
  | 'server_error'
  | 'network'

export class BackupError extends Error {
  constructor(readonly code: BackupErrorCode) {
    super(code)
  }
}

async function functionError(error: unknown): Promise<BackupError> {
  if (error instanceof FunctionsHttpError) {
    const body: unknown = await (error.context as Response).json().catch(() => null)
    const code =
      typeof body === 'object' && body !== null && 'error' in body
        ? (body.error as BackupErrorCode)
        : 'server_error'
    return new BackupError(code)
  }
  return new BackupError('network')
}

/** Downloads an encrypted backup file now. */
export async function downloadBackup(orgId: string | null): Promise<string> {
  const result = await getSupabase().functions.invoke<Blob>('backup-export', {
    body: { orgId, target: 'download' },
  })
  if (result.error) throw await functionError(result.error)
  const blob = result.data
  if (!(blob instanceof Blob)) throw new BackupError('server_error')
  const header = result.response?.headers.get('content-disposition') ?? ''
  const fileName = /filename="([^"]+)"/.exec(header)?.[1] ?? 'lifestyle-backup.lcbackup'
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  return fileName
}

export async function backupToDrive(orgId: string | null): Promise<string> {
  const result = await getSupabase().functions.invoke<{ fileName: string }>('backup-export', {
    body: { orgId, target: 'drive' },
  })
  if (result.error) throw await functionError(result.error)
  if (!result.data) throw new BackupError('server_error')
  return result.data.fileName
}

/** Google's consent page address (the browser goes there next). */
export async function startDriveConnect(): Promise<string> {
  const result = await getSupabase().functions.invoke<{ url: string }>('google-drive-connect', {
    body: {},
  })
  if (result.error) throw await functionError(result.error)
  const url = result.data?.url
  if (!url?.startsWith('https://accounts.google.com/')) throw new BackupError('server_error')
  return url
}

export function backupErrorMessage(error: unknown): string {
  const code = error instanceof BackupError ? error.code : 'server_error'
  switch (code) {
    case 'no_passphrase':
      return 'Set a backup passphrase first.'
    case 'drive_not_connected':
      return 'Connect Google Drive first.'
    case 'drive_not_set_up':
      return 'Save the Google client ID and secret first.'
    case 'unknown_company':
      return 'That company wasn’t found. Refresh and try again.'
    case 'forbidden':
    case 'not_signed_in':
      return 'Only the platform admin, signed in with two-step verification, can run backups.'
    case 'network':
      return 'Couldn’t reach the server. Check your connection and try again.'
    case 'invalid_input':
    case 'backup_failed':
    case 'server_error':
      return 'The backup didn’t finish. Nothing was changed. Try again, and check the history for the reason.'
  }
}

/** Short reason codes in the history, in plain words. */
export function runErrorLabel(code: string | null): string {
  if (!code) return ''
  if (code === 'timed_out') return 'Took too long and was stopped'
  if (code === 'no_passphrase') return 'No passphrase set'
  if (code.startsWith('token_') || code === 'no_access_token')
    return 'Google sign-in expired. Reconnect Drive.'
  if (code === 'drive_not_connected') return 'Google Drive isn’t connected'
  if (code.startsWith('drive_')) return 'Google Drive refused the upload'
  return 'Unexpected error'
}
