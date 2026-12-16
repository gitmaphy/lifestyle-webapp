/**
 * Add a user to a company (session 007, ADR-012; club owners and admins too since ADR-031). Runtime-agnostic: the Deno Edge
 * Function wires real dependencies; the web app reuses the schema; Vitest tests the handler.
 *
 * Every permission check happens in Postgres with the caller's own JWT (super admin + MFA, or
 * owner/admin of an active club who may not add owners; user limit; audit actor). The service role only looks up / invites the account and counts
 * calls for the rate limit. No personal data is logged.
 */
import { z } from 'zod'

export const ORG_ROLES = ['owner', 'admin', 'staff', 'coach', 'member'] as const
export type OrgRole = (typeof ORG_ROLES)[number]

export const addOrgUserSchema = z.object({
  // guid(): any 8-4-4-4-12 id (seed and test ids are not strict RFC 4122 versions).
  orgId: z.guid({ error: 'Choose a company.' }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, { error: 'Use 254 characters or fewer.' })
    .pipe(z.email({ error: 'Enter an email address like name@example.com.' })),
  fullName: z
    .string()
    .trim()
    .min(1, { error: 'Enter their name.' })
    .max(120, { error: 'Use 120 characters or fewer.' }),
  role: z.enum(ORG_ROLES, { error: 'Choose a role.' }),
})
export type AddOrgUserInput = z.infer<typeof addOrgUserSchema>

/** Stable codes the web app maps to messages. */
export type AddOrgUserErrorCode =
  | 'invalid_input'
  | 'not_signed_in'
  | 'forbidden'
  | 'owner_not_allowed'
  | 'unknown_company'
  | 'org_user_limit_reached'
  | 'already_member'
  | 'rate_limited'
  | 'invite_failed'
  | 'server_error'

export type AddOrgUserResult =
  | { status: 201; body: { userId: string; invited: boolean } }
  | { status: 400 | 401 | 403 | 404 | 409 | 429 | 500; body: { error: AddOrgUserErrorCode } }

/** A database error as returned by PostgREST (code + hint), or null on success. */
export type DbError = { code?: string; hint?: string | null } | null

export type AddOrgUserDeps = {
  /** The caller's user id from their verified JWT, or null when the token is missing/invalid. */
  callerId: string | null
  /** RPCs run with the caller's JWT. */
  checkCanAdd: (orgId: string, role: OrgRole) => Promise<DbError>
  addMember: (input: {
    orgId: string
    userId: string
    role: OrgRole
    fullName: string
  }) => Promise<DbError>
  /** Service role. */
  rateLimitHit: (key: string) => Promise<boolean>
  findUserIdByEmail: (email: string) => Promise<string | null>
  inviteUser: (email: string, fullName: string) => Promise<string | null>
}

function fail(
  status: 400 | 401 | 403 | 404 | 409 | 429 | 500,
  error: AddOrgUserErrorCode,
): AddOrgUserResult {
  return { status, body: { error } }
}

function fromDbError(error: NonNullable<DbError>): AddOrgUserResult {
  if (error.hint === 'owner_role_super_admin_only') return fail(403, 'owner_not_allowed')
  if (error.code === '42501') return fail(403, 'forbidden')
  if (error.code === 'P0002') return fail(404, 'unknown_company')
  if (error.hint === 'org_user_limit_reached') return fail(409, 'org_user_limit_reached')
  if (error.hint === 'already_member' || error.code === '23505') return fail(409, 'already_member')
  return fail(500, 'server_error')
}

export async function handleAddOrgUser(
  rawBody: unknown,
  deps: AddOrgUserDeps,
): Promise<AddOrgUserResult> {
  if (!deps.callerId) return fail(401, 'not_signed_in')

  const parsed = addOrgUserSchema.safeParse(rawBody)
  if (!parsed.success) return fail(400, 'invalid_input')
  const input = parsed.data

  // Rate limit every signed-in caller (also callers who will be refused) before any work.
  if (!(await deps.rateLimitHit(`admin-add-org-user:${deps.callerId}`))) {
    return fail(429, 'rate_limited')
  }

  // Permission and free seat next, so nobody is invited into a company they can't join.
  const check = await deps.checkCanAdd(input.orgId, input.role)
  if (check) return fromDbError(check)

  let userId = await deps.findUserIdByEmail(input.email)
  let invited = false
  if (!userId) {
    userId = await deps.inviteUser(input.email, input.fullName)
    if (!userId) return fail(500, 'invite_failed')
    invited = true
  }

  const added = await deps.addMember({
    orgId: input.orgId,
    userId,
    role: input.role,
    fullName: input.fullName,
  })
  if (added) return fromDbError(added)

  return { status: 201, body: { userId, invited } }
}
