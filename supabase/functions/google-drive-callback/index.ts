// Edge Function: Google sends the browser back here after consent (ADR-029). The one-time
// state proves the request started from the super admin's "Connect" within 10 minutes; the
// code is exchanged with PKCE and the refresh token goes straight into Vault.
import { Drive, exchangeCode } from '../_shared/google-drive.ts'
import {
  ALLOWED_ORIGINS,
  DRIVE_REDIRECT_URI,
  secret,
  serviceClient,
  settings,
} from '../_backup/runtime.ts'

function back(origin: string, result: 'connected' | 'failed'): Response {
  const safe = ALLOWED_ORIGINS.includes(origin) ? origin : (ALLOWED_ORIGINS[0] ?? '')
  return new Response(null, {
    status: 303,
    headers: { Location: `${safe}/admin/backups?drive=${result}` },
  })
}

Deno.serve(async (req) => {
  const url = new URL(req.url)
  const state = url.searchParams.get('state') ?? ''
  const code = url.searchParams.get('code') ?? ''
  const service = serviceClient()
  let returnTo = ALLOWED_ORIGINS[0] ?? ''
  try {
    if (!state) return back(returnTo, 'failed')
    const { data } = await service.rpc('service_oauth_state_take', { p_state: state })
    const row = Array.isArray(data)
      ? (data[0] as
          { code_verifier: string; created_by: string | null; return_to: string } | undefined)
      : undefined
    if (!row) return back(returnTo, 'failed')
    returnTo = row.return_to
    if (!row.created_by || !code) return back(returnTo, 'failed')
    // Still a platform admin?
    const { data: admin } = await service
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', row.created_by)
      .maybeSingle()
    if (!admin) return back(returnTo, 'failed')
    const s = await settings(service)
    const clientSecret = await secret(service, 'google_client_secret')
    if (!s.google_client_id || !clientSecret) return back(returnTo, 'failed')
    const { refreshToken, accessToken } = await exchangeCode(fetch, {
      clientId: s.google_client_id,
      clientSecret,
      code,
      verifier: row.code_verifier,
      redirectUri: DRIVE_REDIRECT_URI,
    })
    // Only a label on the page: connecting still works if Google doesn't return it.
    const email = accessToken
      ? await new Drive(fetch, accessToken).accountEmail().catch(() => null)
      : null
    const { error } = await service.rpc('service_drive_connected', {
      p_refresh_token: refreshToken,
      p_by: row.created_by,
      p_email: email,
    })
    return back(returnTo, error ? 'failed' : 'connected')
  } catch {
    console.error('google-drive-callback: unexpected failure')
    return back(returnTo, 'failed')
  }
})
