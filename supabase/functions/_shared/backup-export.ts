/**
 * Build a backup document (ADR-029). Runtime-agnostic: the Edge Functions pass a page reader
 * that uses the service role; Vitest passes fakes. Tables are listed in restore order (parents
 * first). A company backup keeps only that company's rows; platform tables come only with an
 * all-companies backup, except the catalogue and the profiles of the company's people.
 */
import { encryptBackup } from './backup-crypto.ts'

export const BACKUP_FORMAT_VERSION = 1

type Scope = 'platform' | 'org' | 'org_self' | 'members' | 'catalogue' | 'org_plans'

/**
 * Table, its ordering key for stable paging (unique, comma-separated when it takes several
 * columns), and how a company backup filters it. Every public table must be here or in
 * NOT_BACKED_UP: a unit test compares both lists with the migrations.
 */
export const BACKUP_TABLES: readonly { table: string; order: string; scope: Scope }[] = [
  { table: 'facility_types', order: 'key', scope: 'catalogue' },
  { table: 'organizations', order: 'id', scope: 'org_self' },
  { table: 'profiles', order: 'id', scope: 'members' },
  { table: 'platform_admins', order: 'user_id', scope: 'platform' },
  { table: 'org_members', order: 'org_id,user_id', scope: 'org' },
  { table: 'org_features', order: 'org_id,facility_type', scope: 'org' },
  { table: 'org_settings', order: 'org_id', scope: 'org' },
  { table: 'facilities', order: 'id', scope: 'org' },
  { table: 'resources', order: 'id', scope: 'org' },
  { table: 'operating_hours', order: 'id', scope: 'org' },
  { table: 'price_rules', order: 'id', scope: 'org' },
  { table: 'membership_plans', order: 'id', scope: 'org' },
  { table: 'membership_plan_features', order: 'plan_id,facility_type', scope: 'org' },
  { table: 'memberships', order: 'id', scope: 'org' },
  { table: 'coaches', order: 'id', scope: 'org' },
  { table: 'coach_availability', order: 'id', scope: 'org' },
  { table: 'lesson_types', order: 'id', scope: 'org' },
  { table: 'club_sessions', order: 'id', scope: 'org' },
  { table: 'resource_blocks', order: 'id', scope: 'org' },
  { table: 'booking_groups', order: 'id', scope: 'org' },
  { table: 'bookings', order: 'id', scope: 'org' },
  { table: 'entitlement_usage', order: 'id', scope: 'org' },
  { table: 'session_attendees', order: 'id', scope: 'org' },
  { table: 'payments', order: 'id', scope: 'org' },
  { table: 'refunds', order: 'id', scope: 'org' },
  { table: 'check_ins', order: 'id', scope: 'org' },
  { table: 'feed_posts', order: 'id', scope: 'org' },
  { table: 'notifications', order: 'id', scope: 'org' },
  { table: 'audit_log', order: 'id', scope: 'org' },
  { table: 'platform_billing_settings', order: 'id', scope: 'platform' },
  { table: 'platform_payments', order: 'id', scope: 'org' },
  // After organizations and platform_payments: a company backup keeps only the plans they name.
  { table: 'platform_plans', order: 'id', scope: 'org_plans' },
]

/** This server's own backup set-up and history: never part of a backup. */
export const NOT_BACKED_UP: readonly string[] = ['backup_settings', 'backup_runs']

export const PAGE_SIZE = 1000

export type Row = Record<string, unknown>
export type Filter = { column: string; values: string[] } | null

export type ExportDeps = {
  /** One page of rows, ordered by `order`, optionally filtered by `column in values`. */
  readPage: (
    table: string,
    order: string,
    filter: Filter,
    from: number,
    to: number,
  ) => Promise<Row[]>
  /** Sign-ins: ids and emails only. */
  readUsers: (orgId: string | null) => Promise<Row[]>
  now: () => Date
}

export type BackupManifest = {
  format: number
  createdAt: string
  scope: { orgId: string | null; slug: string | null }
  tables: Record<string, number>
  users: number
  includes: 'data only (no uploaded files)'
}

async function readAll(
  deps: ExportDeps,
  table: string,
  order: string,
  filter: Filter,
): Promise<Row[]> {
  const rows: Row[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await deps.readPage(table, order, filter, from, from + PAGE_SIZE - 1)
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}

/** The platform plans a company is on or has paid for. */
function planIds(tables: Record<string, Row[]>): string[] {
  const ids = [
    ...(tables.organizations ?? []).map((o) => o.platform_plan_id),
    ...(tables.platform_payments ?? []).map((p) => p.plan_id),
  ]
  return [...new Set(ids.filter((id) => typeof id === 'string'))]
}

/** Reads every table for the scope and returns the JSON document and its manifest. */
export async function buildBackup(
  deps: ExportDeps,
  orgId: string | null,
): Promise<{ json: string; manifest: BackupManifest; rowCount: number }> {
  const tables: Record<string, Row[]> = {}
  const users = await deps.readUsers(orgId)
  const userIds = users.map((u) => String(u.id))
  for (const t of BACKUP_TABLES) {
    let filter: Filter = null
    if (orgId !== null) {
      if (t.scope === 'platform') continue
      if (t.scope === 'org') filter = { column: 'org_id', values: [orgId] }
      if (t.scope === 'org_self') filter = { column: 'id', values: [orgId] }
      if (t.scope === 'members') filter = { column: 'id', values: userIds }
      if (t.scope === 'org_plans') filter = { column: 'id', values: planIds(tables) }
    }
    if (filter?.values.length === 0) {
      tables[t.table] = []
      continue
    }
    if (filter && filter.values.length > 100) {
      // Keep URLs short: read long id lists in chunks.
      const rows: Row[] = []
      for (let i = 0; i < filter.values.length; i += 100) {
        rows.push(
          ...(await readAll(deps, t.table, t.order, {
            column: filter.column,
            values: filter.values.slice(i, i + 100),
          })),
        )
      }
      tables[t.table] = rows
    } else {
      tables[t.table] = await readAll(deps, t.table, t.order, filter)
    }
  }
  const org = orgId === null ? undefined : tables.organizations?.at(0)
  const counts = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length]))
  const manifest: BackupManifest = {
    format: BACKUP_FORMAT_VERSION,
    createdAt: deps.now().toISOString(),
    scope: { orgId, slug: typeof org?.slug === 'string' ? org.slug : null },
    tables: counts,
    users: users.length,
    includes: 'data only (no uploaded files)',
  }
  const rowCount = Object.values(counts).reduce((n, c) => n + c, 0)
  return { json: JSON.stringify({ manifest, users, tables }), manifest, rowCount }
}

export function backupFileName(manifest: BackupManifest): string {
  const stamp = manifest.createdAt.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  return `lifestyle-backup_${manifest.scope.slug ?? 'all-companies'}_${stamp}.lcbackup`
}

export type ExportResult =
  | {
      ok: true
      file: Uint8Array<ArrayBuffer>
      fileName: string
      rowCount: number
      manifest: BackupManifest
    }
  | { ok: false; error: 'no_passphrase' | 'unknown_company' }

/** Builds and encrypts one backup. */
export async function exportBackup(
  deps: ExportDeps & { passphrase: string | null },
  orgId: string | null,
): Promise<ExportResult> {
  if (!deps.passphrase) return { ok: false, error: 'no_passphrase' }
  const built = await buildBackup(deps, orgId)
  if (orgId !== null && built.manifest.scope.slug === null)
    return { ok: false, error: 'unknown_company' }
  const file = await encryptBackup(built.json, deps.passphrase)
  return {
    ok: true,
    file,
    fileName: backupFileName(built.manifest),
    rowCount: built.rowCount,
    manifest: built.manifest,
  }
}
