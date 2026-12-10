import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as typesApi from '@/features/facility-types/api'
import * as membershipsApi from '@/features/memberships/api'
import * as settingsApi from '@/features/org-settings/api'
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
vi.mock('@/features/org-settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/org-settings/api')>()
  return { ...actual, getOrgSettings: vi.fn() }
})
vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))

const auth = vi.mocked(authApi)
const api = vi.mocked(membershipsApi)

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.isPlatformAdmin.mockResolvedValue(false)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
  auth.fetchMyOrgs.mockResolvedValue([
    {
      orgId: 'org-a',
      slug: 'club-a',
      name: 'Club A',
      status: 'active',
      timezone: 'Asia/Manila',
      currency: 'PHP',
      role: 'member',
      enabledFeatures: ['tennis'],
    },
  ])
  vi.mocked(settingsApi).getOrgSettings.mockRejectedValue(new Error('not needed'))
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    {
      key: 'tennis',
      name: 'Tennis',
      config: { resource: { singular: 'Court', plural: 'Courts' }, attributes: [] },
    },
  ])
})

describe('Membership page', () => {
  it('shows the plan and the free hours left this month', async () => {
    api.getMyEntitlements.mockResolvedValue({
      membershipId: 'm-1',
      planName: 'Tennis annual',
      planKind: 'annual',
      startsOn: '2026-01-01',
      endsOn: '2099-12-31',
      status: 'active',
      visitsLeft: null,
      visitsTotal: null,
      sports: [{ facilityType: 'tennis', freeMinutes: 240, usedMinutes: 150 }],
    })
    renderApp('/c/club-a/membership')
    expect(await screen.findByRole('heading', { name: 'Tennis annual' })).toBeInTheDocument()
    expect(screen.getByText('Active until Dec 31, 2099.')).toBeInTheDocument()
    expect(screen.getByText('1.5 hours left of 4 hours')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Tennis' })).toHaveAttribute(
      'aria-valuenow',
      '38',
    )
  })

  it('shows punch-card visits', async () => {
    api.getMyEntitlements.mockResolvedValue({
      membershipId: 'm-2',
      planName: '10 visits',
      planKind: 'punch_card',
      startsOn: '2026-01-01',
      endsOn: '2099-03-31',
      status: 'active',
      visitsLeft: 7,
      visitsTotal: 10,
      sports: [{ facilityType: 'tennis', freeMinutes: 0, usedMinutes: 0 }],
    })
    renderApp('/c/club-a/membership')
    expect(await screen.findByText('7 of 10')).toBeInTheDocument()
    expect(screen.queryByText('Free court hours this month')).not.toBeInTheDocument()
  })

  it('explains what to do without a membership', async () => {
    api.getMyEntitlements.mockResolvedValue(null)
    renderApp('/c/club-a/membership')
    expect(await screen.findByText('No membership yet')).toBeInTheDocument()
  })
})
