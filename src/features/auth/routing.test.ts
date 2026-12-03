import { describe, expect, it } from 'vitest'
import { isConsoleRole, resolveHomePath, safeNextPath, type OrgRole } from './routing'

const org = (slug: string, role: OrgRole) => ({ slug, role })

describe('resolveHomePath', () => {
  it('sends a super admin without MFA to the MFA step', () => {
    expect(resolveHomePath({ isPlatformAdmin: true, aal: 'aal1', orgs: [] })).toBe('/mfa')
  })

  it('sends a super admin with MFA to /admin, even if they also belong to a club', () => {
    expect(
      resolveHomePath({ isPlatformAdmin: true, aal: 'aal2', orgs: [org('club-a', 'owner')] }),
    ).toBe('/admin')
  })

  it.each<[OrgRole, string]>([
    ['owner', '/app/club-a'],
    ['admin', '/app/club-a'],
    ['staff', '/app/club-a'],
    ['coach', '/app/club-a'],
    ['member', '/c/club-a'],
  ])('sends a single-club %s to %s', (role, path) => {
    expect(
      resolveHomePath({ isPlatformAdmin: false, aal: 'aal1', orgs: [org('club-a', role)] }),
    ).toBe(path)
  })

  it('sends a user in several clubs to the club picker', () => {
    expect(
      resolveHomePath({
        isPlatformAdmin: false,
        aal: 'aal1',
        orgs: [org('club-a', 'staff'), org('club-b', 'member')],
      }),
    ).toBe('/choose-company')
  })

  it('sends a user with no club to the no-access page', () => {
    expect(resolveHomePath({ isPlatformAdmin: false, aal: 'aal1', orgs: [] })).toBe('/no-access')
  })
})

describe('isConsoleRole', () => {
  it('treats only members as member-app users', () => {
    expect(isConsoleRole('member')).toBe(false)
    expect(isConsoleRole('coach')).toBe(true)
  })
})

describe('safeNextPath', () => {
  it.each([
    ['/c/club-a/book', '/c/club-a/book'],
    ['/app/club-a?tab=1', '/app/club-a?tab=1'],
  ])('keeps the internal path %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected)
  })

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    '/ok\nLocation: x',
    '',
    null,
    undefined,
  ])('rejects %s', (input) => {
    expect(safeNextPath(input)).toBeNull()
  })
})
