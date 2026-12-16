import { describe, expect, it, vi } from 'vitest'
import { handleAddOrgUser, type AddOrgUserDeps } from './add-org-user'

const ORG = '20000000-0000-4000-8000-00000000000a'
const valid = { orgId: ORG, email: ' New.Coach@Example.test ', fullName: 'Coach 1', role: 'coach' }

function deps(overrides: Partial<AddOrgUserDeps> = {}): AddOrgUserDeps {
  return {
    callerId: 'super-admin-id',
    checkCanAdd: vi.fn(() => Promise.resolve(null)),
    addMember: vi.fn(() => Promise.resolve(null)),
    rateLimitHit: vi.fn(() => Promise.resolve(true)),
    findUserIdByEmail: vi.fn(() => Promise.resolve(null)),
    inviteUser: vi.fn(() => Promise.resolve('new-user-id')),
    ...overrides,
  }
}

describe('handleAddOrgUser', () => {
  it('invites a new person and adds them with the caller’s permissions', async () => {
    const d = deps()
    const result = await handleAddOrgUser(valid, d)
    expect(result).toEqual({ status: 201, body: { userId: 'new-user-id', invited: true } })
    expect(d.inviteUser).toHaveBeenCalledWith('new.coach@example.test', 'Coach 1')
    expect(d.addMember).toHaveBeenCalledWith({
      orgId: ORG,
      userId: 'new-user-id',
      role: 'coach',
      fullName: 'Coach 1',
    })
  })

  it('adds an existing account without sending an invite', async () => {
    const d = deps({ findUserIdByEmail: vi.fn(() => Promise.resolve('existing-id')) })
    const result = await handleAddOrgUser(valid, d)
    expect(result).toEqual({ status: 201, body: { userId: 'existing-id', invited: false } })
    expect(d.inviteUser).not.toHaveBeenCalled()
  })

  it('returns 401 without a signed-in caller', async () => {
    const d = deps({ callerId: null })
    expect((await handleAddOrgUser(valid, d)).status).toBe(401)
    expect(d.checkCanAdd).not.toHaveBeenCalled()
  })

  it('returns 403 for a caller who cannot manage the club, before any lookup or invite', async () => {
    const d = deps({ checkCanAdd: vi.fn(() => Promise.resolve({ code: '42501' })) })
    expect(await handleAddOrgUser(valid, d)).toEqual({ status: 403, body: { error: 'forbidden' } })
    expect(d.findUserIdByEmail).not.toHaveBeenCalled()
    expect(d.inviteUser).not.toHaveBeenCalled()
    expect(d.addMember).not.toHaveBeenCalled()
  })

  it('refuses the owner role for club callers before any invite, and passes the role on', async () => {
    const d = deps({
      checkCanAdd: vi.fn(() =>
        Promise.resolve({ code: '42501', hint: 'owner_role_super_admin_only' }),
      ),
    })
    expect(await handleAddOrgUser({ ...valid, role: 'owner' }, d)).toEqual({
      status: 403,
      body: { error: 'owner_not_allowed' },
    })
    expect(d.checkCanAdd).toHaveBeenCalledWith(valid.orgId, 'owner')
    expect(d.inviteUser).not.toHaveBeenCalled()
  })

  it('returns 409 with a friendly code when the company is full (pre-check)', async () => {
    const d = deps({
      checkCanAdd: vi.fn(() => Promise.resolve({ code: 'P0001', hint: 'org_user_limit_reached' })),
    })
    expect(await handleAddOrgUser(valid, d)).toEqual({
      status: 409,
      body: { error: 'org_user_limit_reached' },
    })
    expect(d.inviteUser).not.toHaveBeenCalled()
  })

  it('returns 409 when the limit is hit at insert time (race)', async () => {
    const d = deps({
      addMember: vi.fn(() => Promise.resolve({ code: 'P0001', hint: 'org_user_limit_reached' })),
    })
    expect((await handleAddOrgUser(valid, d)).body).toEqual({ error: 'org_user_limit_reached' })
  })

  it('returns 409 when the person is already in the company', async () => {
    const d = deps({
      findUserIdByEmail: vi.fn(() => Promise.resolve('existing-id')),
      addMember: vi.fn(() => Promise.resolve({ code: '23505', hint: 'already_member' })),
    })
    expect(await handleAddOrgUser(valid, d)).toEqual({
      status: 409,
      body: { error: 'already_member' },
    })
  })

  it('returns 429 when the caller is over the rate limit', async () => {
    const d = deps({ rateLimitHit: vi.fn(() => Promise.resolve(false)) })
    expect((await handleAddOrgUser(valid, d)).status).toBe(429)
    expect(d.checkCanAdd).not.toHaveBeenCalled()
    expect(d.inviteUser).not.toHaveBeenCalled()
  })

  it.each([
    [{ ...valid, email: 'not-an-email' }],
    [{ ...valid, role: 'super_admin' }],
    [{ ...valid, fullName: '  ' }],
    [{ ...valid, orgId: 'club-a' }],
    [null],
  ])('returns 400 for invalid input %#', async (body) => {
    const d = deps()
    expect(await handleAddOrgUser(body, d)).toEqual({
      status: 400,
      body: { error: 'invalid_input' },
    })
    expect(d.checkCanAdd).not.toHaveBeenCalled()
  })

  it('returns 500 when the invite cannot be sent', async () => {
    const d = deps({ inviteUser: vi.fn(() => Promise.resolve(null)) })
    expect(await handleAddOrgUser(valid, d)).toEqual({
      status: 500,
      body: { error: 'invite_failed' },
    })
    expect(d.addMember).not.toHaveBeenCalled()
  })
})
