// Deno-only wiring (outside _shared so the web ESLint/TS config skips it) for the backup Edge Functions (ADR-029). Logic lives in backup-handlers.ts.
// The service role is read from the Edge runtime's environment, never from the repo or browser.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { accessToken, Drive } from '../_shared/google-drive.ts'
import type { RunDeps } from '../_shared/backup-handlers.ts'

export const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
export const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
export const ALLOWED_ORIGINS = (
  Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173,http://localhost:4173'
)
  .split(',')
  .map((o) => o.trim())
/** Public address of the functions (Google redirects the browser here). */
export const FUNCTIONS_URL = Deno.env.get('FUNCTIONS_PUBLIC_URL') ?? `${SUPABASE_URL}/functions/v1`
export const DRIVE_REDIRECT_URI = `${FUNCTIONS_URL}/google-drive-callback`

export function appOrigin(origin: string | null): string {
  return origin && ALLOWED_ORIGINS.includes(origin) ? origin : (ALLOWED_ORIGINS[0] ?? '')
}

export function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': appOrigin(origin),
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Expose-Headers': 'content-disposition',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

export function json(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  })
}

export function serviceClient(): SupabaseClient {
  return createClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function callerClient(authorization: string): SupabaseClient {
  return createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function secret(service: SupabaseClient, name: string): Promise<string | null> {
  const { data, error } = await service.rpc('service_backup_secret', { p_name: name })
  if (error) throw new Error('secret_read')
  return typeof data === 'string' && data !== '' ? data : null
}

type Settings = {
  keep_count: number
  folder_name: string
  drive_folder_id: string | null
  per_company_files: boolean
  google_client_id: string | null
  drive_connected: boolean
  scope_org_id: string | null
}

export async function settings(service: SupabaseClient): Promise<Settings> {
  const { data, error } = await service.rpc('service_backup_settings')
  const row: unknown = Array.isArray(data) ? data[0] : null
  if (error || !row) throw new Error('settings_read')
  return row as Settings
}

/** Everything a backup run needs, with the service role. */
export async function runDeps(service: SupabaseClient, by: string | null): Promise<RunDeps> {
  const s = await settings(service)
  return {
    now: () => new Date(),
    passphrase: await secret(service, 'backup_passphrase'),
    readPage: async (table, order, filter, from, to) => {
      let query = service.from(table).select('*').range(from, to)
      for (const column of order.split(',')) query = query.order(column)
      if (filter) query = query.in(filter.column, filter.values)
      const { data, error } = await query
      if (error) throw new Error('read_failed')
      return data as Record<string, unknown>[]
    },
    readUsers: async (orgId) => {
      const { data, error } = await service.rpc('service_backup_users', { p_org_id: orgId })
      if (error) throw new Error('read_failed')
      return data as Record<string, unknown>[]
    },
    startRun: async (kind, target, orgId) => {
      const { data, error } = await service.rpc('service_backup_run_start', {
        p_kind: kind,
        p_target: target,
        p_org_id: orgId,
        p_by: by,
      })
      if (error || typeof data !== 'string') throw new Error('run_start')
      return data
    },
    finishRun: async (runId, r) => {
      await service.rpc('service_backup_run_finish', {
        p_run_id: runId,
        p_ok: r.ok,
        p_file_name: r.fileName ?? null,
        p_size: r.size ?? null,
        p_rows: r.rows ?? null,
        p_error: r.error ?? null,
      })
    },
    openDrive: async () => {
      if (!s.drive_connected || !s.google_client_id) return null
      const [clientSecret, refreshToken] = await Promise.all([
        secret(service, 'google_client_secret'),
        secret(service, 'google_refresh_token'),
      ])
      if (!clientSecret || !refreshToken) return null
      const token = await accessToken(fetch, {
        clientId: s.google_client_id,
        clientSecret,
        refreshToken,
      })
      return new Drive(fetch, token)
    },
    driveSettings: () =>
      Promise.resolve({
        folderName: s.folder_name,
        folderId: s.drive_folder_id,
        keepCount: s.keep_count,
        perCompanyFiles: s.per_company_files,
      }),
    saveFolderId: async (id) => {
      await service.rpc('service_drive_folder', { p_folder_id: id })
    },
    listCompanies: async () => {
      const { data, error } = await service
        .from('organizations')
        .select('id, slug')
        .neq('status', 'archived')
        .order('slug')
      if (error) throw new Error('read_failed')
      return data as { id: string; slug: string }[]
    },
  }
}
