// Edge Function: start connecting Google Drive (ADR-029). The super admin's JWT is checked in
// Postgres; the function returns Google's consent address with state + PKCE.
import { authUrl, pkceChallenge, randomToken } from '../_shared/google-drive.ts'
import {
  appOrigin,
  callerClient,
  corsHeaders,
  DRIVE_REDIRECT_URI,
  json,
  secret,
  serviceClient,
  settings,
} from '../_backup/runtime.ts'

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin')
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(origin) })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin)
  try {
    const authorization = req.headers.get('Authorization') ?? ''
    const asCaller = callerClient(authorization)
    const token = authorization.replace(/^Bearer\s+/i, '')
    const { data: userData } = token ? await asCaller.auth.getUser(token) : { data: { user: null } }
    const userId = userData.user?.id
    if (!userId) return json(401, { error: 'not_signed_in' }, origin)
    if ((await asCaller.rpc('admin_backup_check')).error)
      return json(403, { error: 'forbidden' }, origin)

    const service = serviceClient()
    const s = await settings(service)
    if (!s.google_client_id || !(await secret(service, 'google_client_secret'))) {
      return json(409, { error: 'drive_not_set_up' }, origin)
    }
    const state = randomToken()
    const verifier = randomToken(48)
    const { error } = await service.rpc('service_oauth_state_save', {
      p_state: state,
      p_verifier: verifier,
      p_user: userId,
      p_return_to: appOrigin(origin),
    })
    if (error) throw new Error('state')
    const url = authUrl({
      clientId: s.google_client_id,
      redirectUri: DRIVE_REDIRECT_URI,
      state,
      challenge: await pkceChallenge(verifier),
    })
    return json(200, { url }, origin)
  } catch {
    console.error('google-drive-connect: unexpected failure')
    return json(500, { error: 'server_error' }, origin)
  }
})
