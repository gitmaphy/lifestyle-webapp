// Edge Function: the super admin, or a club owner/admin, adds a person to a club (ADR-012, ADR-031).
// Deno entry only: all logic lives in ../_shared/add-org-user.ts (unit-tested with Vitest).
import { createClient } from '@supabase/supabase-js'
import { handleAddOrgUser, type DbError } from '../_shared/add-org-user.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? ''
// Read from the Edge runtime's environment, never from the repo or the browser.
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const ALLOWED_ORIGINS = (
  Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5173,http://localhost:4173'
)
  .split(',')
  .map((o) => o.trim())

// 30 people per caller per 10 minutes.
const RATE_MAX = 30
const RATE_WINDOW_SECONDS = 600

/** The caller's origin when it is one of ours, otherwise the first allowed origin. */
function appOrigin(origin: string | null): string {
  return origin && ALLOWED_ORIGINS.includes(origin) ? origin : (ALLOWED_ORIGINS[0] ?? '')
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = appOrigin(origin)
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function json(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  })
}

const asDbError = (error: { code?: string; hint?: string | null } | null): DbError =>
  error ? { code: error.code, hint: error.hint } : null

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin')
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(origin) })
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin)

  const authorization = req.headers.get('Authorization') ?? ''
  // Caller-scoped client: RPCs run as the signed-in user, so RLS and is_super_admin() apply.
  const asCaller = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const service = createClient(SUPABASE_URL, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const token = authorization.replace(/^Bearer\s+/i, '')
  const { data: userData } = token ? await asCaller.auth.getUser(token) : { data: { user: null } }

  let body: unknown = null
  try {
    body = await req.json()
  } catch {
    body = null
  }

  try {
    const result = await handleAddOrgUser(body, {
      callerId: userData.user?.id ?? null,
      checkCanAdd: async (orgId, role) =>
        asDbError(
          (
            await asCaller.rpc('admin_check_can_add_org_member', {
              p_org_id: orgId,
              p_role: role,
            })
          ).error,
        ),
      addMember: async ({ orgId, userId, role, fullName }) =>
        asDbError(
          (
            await asCaller.rpc('admin_add_org_member', {
              p_org_id: orgId,
              p_user_id: userId,
              p_role: role,
              p_full_name: fullName,
            })
          ).error,
        ),
      rateLimitHit: async (key) => {
        const { data, error } = await service.rpc('service_rate_limit_hit', {
          p_key: key,
          p_max: RATE_MAX,
          p_window_seconds: RATE_WINDOW_SECONDS,
        })
        return !error && data === true
      },
      findUserIdByEmail: async (email) => {
        const { data, error } = await service.rpc('service_find_user_id_by_email', {
          p_email: email,
        })
        if (error) throw new Error('lookup failed')
        return typeof data === 'string' ? data : null
      },
      inviteUser: async (email, fullName) => {
        const { data, error } = await service.auth.admin.inviteUserByEmail(email, {
          data: { full_name: fullName },
          // The invite link lands on the app's set-password page.
          redirectTo: `${appOrigin(origin)}/reset-password`,
        })
        return error ? null : (data.user?.id ?? null)
      },
    })
    return json(result.status, result.body, origin)
  } catch {
    // Generic error only: no emails, names or tokens in logs or responses (CLAUDE.md §7.2).
    console.error('admin-add-org-user: unexpected failure')
    return json(500, { error: 'server_error' }, origin)
  }
})
