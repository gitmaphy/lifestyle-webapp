import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as companiesApi from '@/features/companies/api'
import { fakeSession, renderApp } from '@/test/render-app'

vi.mock('@/features/auth/api', () => ({
  getSession: vi.fn(),
  onAuthChange: vi.fn(() => () => undefined),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
  isPlatformAdmin: vi.fn(),
  fetchMyOrgs: vi.fn(),
  getAssuranceLevel: vi.fn(),
  startTotpEnrolment: vi.fn(),
  getVerifiedTotpFactorId: vi.fn(),
  verifyTotp: vi.fn(),
}))
vi.mock('@/features/companies/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/companies/api')>()
  return { ...actual, listCompanies: vi.fn() }
})

const auth = vi.mocked(authApi)
const companies = vi.mocked(companiesApi)

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.fetchMyOrgs.mockResolvedValue([])
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal2', next: 'aal2' })
  companies.listCompanies.mockResolvedValue([
    {
      id: 'org-a',
      slug: 'club-a',
      name: 'Club A',
      status: 'active',
      paidUntil: null,
      timezone: 'Asia/Manila',
      currency: 'PHP',
      maxUsers: 20,
      usersUsed: 3,
      maxCoaches: null,
      coachesUsed: 0,
      maxCourts: null,
      courtsUsed: 0,
      maxLessonTypes: null,
      lessonTypesUsed: 0,
      enabledFeatures: ['tennis'],
      version: '2026-12-09T00:00:00+00:00',
    },
  ])
})

describe('club links opened by the super admin', () => {
  it('go to the read-only support view of that club', async () => {
    auth.isPlatformAdmin.mockResolvedValue(true)
    const { router } = renderApp('/c/club-a')
    await vi.waitFor(() => {
      expect(router.state.location.pathname).toBe('/admin/companies/org-a/support')
    })
  })

  it('still show "no access" to people who are not in the club', async () => {
    auth.isPlatformAdmin.mockResolvedValue(false)
    renderApp('/c/club-a')
    expect(await screen.findByText(/You don’t have access to this club/)).toBeInTheDocument()
  })
})
