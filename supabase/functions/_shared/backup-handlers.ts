/**
 * Backup Edge Function handlers (ADR-029). Runtime-agnostic and unit-tested; the Deno entry
 * files wire Supabase and fetch. Permission checks run in Postgres with the caller's JWT
 * (super admin + MFA); the service role only reads data, secrets and writes run history.
 */
import { z } from 'zod'
import type { DriveFile } from './google-drive.ts'
import { exportBackup, type ExportDeps, type ExportResult } from './backup-export.ts'
import { pickExpired } from './backup-schedule.ts'

export const backupRequestSchema = z.object({
  orgId: z.guid().nullable(),
  target: z.enum(['download', 'drive']),
})

export type DbError = { code?: string; hint?: string | null } | null

export type DriveLike = {
  folder: (name: string, parent?: string) => Promise<string>
  folderExists: (id: string) => Promise<boolean>
  upload: (folderId: string, name: string, bytes: Uint8Array<ArrayBuffer>) => Promise<string>
  backups: (folderId: string) => Promise<DriveFile[]>
  trash: (id: string) => Promise<void>
}

export type DriveSettings = {
  folderName: string
  folderId: string | null
  keepCount: number
  perCompanyFiles: boolean
}

export type RunDeps = ExportDeps & {
  passphrase: string | null
  startRun: (
    kind: 'manual' | 'scheduled',
    target: 'download' | 'drive',
    orgId: string | null,
  ) => Promise<string>
  finishRun: (
    runId: string,
    r: { ok: boolean; fileName?: string; size?: number; rows?: number; error?: string },
  ) => Promise<void>
  /** Null when Google Drive isn't connected. */
  openDrive: () => Promise<DriveLike | null>
  driveSettings: () => Promise<DriveSettings>
  saveFolderId: (id: string) => Promise<void>
  listCompanies: () => Promise<{ id: string; slug: string }[]>
}

/** Upload one file into a folder and keep only the newest `keep` there. */
async function uploadAndPrune(
  drive: DriveLike,
  folderId: string,
  file: ExportResult & { ok: true },
  keep: number,
) {
  await drive.upload(folderId, file.fileName, file.file)
  for (const old of pickExpired(await drive.backups(folderId), keep)) await drive.trash(old.id)
}

/** Backs up to Drive: the main file, plus one per company in its own sub-folder if asked. */
export async function backupToDrive(
  deps: RunDeps,
  drive: DriveLike,
  orgId: string | null,
): Promise<ExportResult> {
  const settings = await deps.driveSettings()
  let folderId = settings.folderId
  if (!folderId || !(await drive.folderExists(folderId))) {
    folderId = await drive.folder(settings.folderName)
    await deps.saveFolderId(folderId)
  }
  const main = await exportBackup(deps, orgId)
  if (!main.ok) return main
  await uploadAndPrune(drive, folderId, main, settings.keepCount)
  if (orgId === null && settings.perCompanyFiles) {
    for (const company of await deps.listCompanies()) {
      const one = await exportBackup(deps, company.id)
      if (!one.ok) continue
      await uploadAndPrune(
        drive,
        await drive.folder(company.slug, folderId),
        one,
        settings.keepCount,
      )
    }
  }
  return main
}

export type ExportResponse =
  | { status: 200; kind: 'file'; fileName: string; file: Uint8Array<ArrayBuffer> }
  | { status: 200; kind: 'json'; body: { fileName: string } }
  | { status: 400 | 401 | 403 | 404 | 409 | 500; kind: 'json'; body: { error: string } }

const fail = (status: 400 | 401 | 403 | 404 | 409 | 500, error: string): ExportResponse => ({
  status,
  kind: 'json',
  body: { error },
})

/** Manual backup by the super admin: download, or upload to Drive now. */
export async function handleBackupExport(
  body: unknown,
  deps: RunDeps & { callerId: string | null; checkSuperAdmin: () => Promise<DbError> },
): Promise<ExportResponse> {
  if (!deps.callerId) return fail(401, 'not_signed_in')
  const allowed = await deps.checkSuperAdmin()
  if (allowed)
    return fail(
      allowed.code === '42501' ? 403 : 500,
      allowed.code === '42501' ? 'forbidden' : 'server_error',
    )
  const parsed = backupRequestSchema.safeParse(body)
  if (!parsed.success) return fail(400, 'invalid_input')
  const { orgId, target } = parsed.data
  if (!deps.passphrase) return fail(409, 'no_passphrase')

  // The run is recorded before Google is called, so an expired sign-in shows in the history.
  const runId = await deps.startRun('manual', target, orgId)
  try {
    const drive = target === 'drive' ? await deps.openDrive() : null
    if (target === 'drive' && !drive) {
      await deps.finishRun(runId, { ok: false, error: 'drive_not_connected' })
      return fail(409, 'drive_not_connected')
    }
    const result = drive ? await backupToDrive(deps, drive, orgId) : await exportBackup(deps, orgId)
    if (!result.ok) {
      await deps.finishRun(runId, { ok: false, error: result.error })
      return fail(result.error === 'unknown_company' ? 404 : 409, result.error)
    }
    await deps.finishRun(runId, {
      ok: true,
      fileName: result.fileName,
      size: result.file.byteLength,
      rows: result.rowCount,
    })
    return target === 'download'
      ? { status: 200, kind: 'file', fileName: result.fileName, file: result.file }
      : { status: 200, kind: 'json', body: { fileName: result.fileName } }
  } catch (e) {
    await deps.finishRun(runId, { ok: false, error: reason(e) })
    return fail(500, 'backup_failed')
  }
}

/** A short code for the history table: never data, tokens or messages from Google. */
export function reason(e: unknown): string {
  const msg = e instanceof Error ? e.message : ''
  return /^(drive|token)_\d{3}$|^drive_(folder|upload)$|^no_(access|refresh)_token$/.test(msg)
    ? msg
    : 'unexpected'
}

/** Constant-time compare for the cron secret. */
export function sameSecret(a: string, b: string): boolean {
  if (a === '' || a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** Scheduled run from pg_cron (secret header), always to Drive. */
export async function handleScheduledRun(
  given: string,
  deps: RunDeps & { cronSecret: string | null; scopeOrgId: string | null },
): Promise<{ status: 200 | 401 | 409 | 500; body: { error?: string; fileName?: string } }> {
  if (!deps.cronSecret || !sameSecret(given, deps.cronSecret))
    return { status: 401, body: { error: 'unauthorized' } }
  // The run is recorded first: a scheduled backup that can't start must show in the history.
  const runId = await deps.startRun('scheduled', 'drive', deps.scopeOrgId)
  try {
    const drive = deps.passphrase ? await deps.openDrive() : null
    if (!drive) {
      const error = deps.passphrase ? 'drive_not_connected' : 'no_passphrase'
      await deps.finishRun(runId, { ok: false, error })
      return { status: 409, body: { error } }
    }
    const result = await backupToDrive(deps, drive, deps.scopeOrgId)
    if (!result.ok) {
      await deps.finishRun(runId, { ok: false, error: result.error })
      return { status: 409, body: { error: result.error } }
    }
    await deps.finishRun(runId, {
      ok: true,
      fileName: result.fileName,
      size: result.file.byteLength,
      rows: result.rowCount,
    })
    return { status: 200, body: { fileName: result.fileName } }
  } catch (e) {
    await deps.finishRun(runId, { ok: false, error: reason(e) })
    return { status: 500, body: { error: 'backup_failed' } }
  }
}
