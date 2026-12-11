// Edge Function: scheduled backup to Google Drive, called by pg_cron through pg_net with a
// secret from Vault (ADR-029). No user JWT; verify_jwt is off for this function only.
import { handleScheduledRun } from '../_shared/backup-handlers.ts'
import { runDeps, secret, serviceClient, settings } from '../_backup/runtime.ts'

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 })
  try {
    const service = serviceClient()
    const cronSecret = await secret(service, 'backup_cron_secret')
    const given = req.headers.get('x-backup-secret') ?? ''
    // Check the secret before reading anything else.
    if (!cronSecret || given.length !== cronSecret.length) {
      return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
    }
    const s = await settings(service)
    const deps = await runDeps(service, null)
    const result = await handleScheduledRun(given, {
      ...deps,
      cronSecret,
      scopeOrgId: s.scope_org_id,
    })
    return new Response(JSON.stringify(result.body), {
      status: result.status,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch {
    console.error('backup-run: unexpected failure')
    return new Response(JSON.stringify({ error: 'server_error' }), { status: 500 })
  }
})
