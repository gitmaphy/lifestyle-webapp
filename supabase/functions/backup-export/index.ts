// Edge Function: the super admin backs up now, as a download or to Google Drive (ADR-029).
import { handleBackupExport } from '../_shared/backup-handlers.ts'
import { callerClient, corsHeaders, json, runDeps, serviceClient } from '../_backup/runtime.ts'

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin')
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(origin) })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin)

  const authorization = req.headers.get('Authorization') ?? ''
  const asCaller = callerClient(authorization)
  const token = authorization.replace(/^Bearer\s+/i, '')
  const { data: userData } = token ? await asCaller.auth.getUser(token) : { data: { user: null } }
  let body: unknown = null
  try {
    body = await req.json()
  } catch {
    body = null
  }
  try {
    const callerId = userData.user?.id ?? null
    const checkSuperAdmin = async () => {
      const { error } = await asCaller.rpc('admin_backup_check')
      return error ? { code: error.code, hint: error.hint } : null
    }
    // Check first, so nothing is read with the service role for anyone else.
    const denied = callerId ? await checkSuperAdmin() : null
    if (!callerId || denied) {
      return json(callerId ? 403 : 401, { error: callerId ? 'forbidden' : 'not_signed_in' }, origin)
    }
    const deps = await runDeps(serviceClient(), callerId)
    const result = await handleBackupExport(body, {
      ...deps,
      callerId,
      checkSuperAdmin: () => Promise.resolve(null),
    })
    if (result.kind === 'file') {
      return new Response(result.file, {
        status: 200,
        headers: {
          ...corsHeaders(origin),
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${result.fileName}"`,
          'Cache-Control': 'no-store',
        },
      })
    }
    return json(result.status, result.body, origin)
  } catch {
    // Generic error only: no data, tokens or messages in logs (CLAUDE.md §7.2).
    console.error('backup-export: unexpected failure')
    return json(500, { error: 'server_error' }, origin)
  }
})
