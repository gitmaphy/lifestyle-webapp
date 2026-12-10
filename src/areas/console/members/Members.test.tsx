import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import type { MyOrg } from '@/features/auth/routing'
import * as typesApi from '@/features/facility-types/api'
import * as membershipsApi from '@/features/memberships/api'
import type { ClubMember, Plan } from '@/features/memberships/api'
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
vi.mock('@/features/memberships/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/memberships/api')>()
  return {
    ...actual,
    listPlans: vi.fn(),
    savePlan: vi.fn(),
    setPlanActive: vi.fn(),
    listMembers: vi.fn(),
    getMemberships: vi.fn(),
    assignMembership: vi.fn(),
    changeMembership: vi.fn(),
  }
})
vi.mock('@/features/org-settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/org-settings/api')>()
  return { ...actual, getOrgSettings: vi.fn() }
})
vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))

const auth = vi.mocked(authApi)
const api = vi.mocked(membershipsApi)

const monthly: Plan = {
  id: 'plan-1',
  name: 'Tennis monthly',
  kind: 'monthly',
  price: 1500,
  currency: 'PHP',
  visits: null,
  validDays: null,
  description: null,
  active: true,
  features: [{ facilityType: 'tennis', freeHours: 4 }],
}
const member: ClubMember = {
  userId: 'user-1',
  name: 'Member 1',
  email: 'member1@example.test',
  role: 'member',
  membershipId: null,
  planName: null,
  planKind: null,
  startsOn: null,
  endsOn: null,
  state: 'none',
  visitsLeft: null,
}

function signedInAs(role: MyOrg['role']) {
  auth.fetchMyOrgs.mockResolvedValue([
    {
      orgId: 'org-a',
      slug: 'club-a',
      name: 'Club A',
      status: 'active',
      timezone: 'Asia/Manila',
      currency: 'PHP',
      role,
      enabledFeatures: ['tennis', 'pickleball'],
    },
  ])
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.isPlatformAdmin.mockResolvedValue(false)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
  vi.mocked(settingsApi).getOrgSettings.mockRejectedValue(new Error('not needed'))
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    {
      key: 'tennis',
      name: 'Tennis',
      config: { resource: { singular: 'Court', plural: 'Courts' }, attributes: [] },
    },
    {
      key: 'pickleball',
      name: 'Pickleball',
      config: { resource: { singular: 'Court', plural: 'Courts' }, attributes: [] },
    },
  ])
  api.listPlans.mockResolvedValue([])
  api.listMembers.mockResolvedValue([member])
  api.getMemberships.mockResolvedValue([])
  signedInAs('owner')
})

describe('Membership plans', () => {
  it('checks the form and adds a punch card', async () => {
    api.savePlan.mockResolvedValue('plan-2')
    const user = userEvent.setup()
    renderApp('/app/club-a/members/plans')
    expect(await screen.findByText('No plans yet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add plan' }))
    const panel = await screen.findByRole('dialog', { name: 'Add a plan' })
    await user.click(within(panel).getByRole('button', { name: 'Add plan' }))
    expect(await within(panel).findByText('Enter a name.')).toBeInTheDocument()
    expect(within(panel).getByText('Choose at least one sport.')).toBeInTheDocument()

    await user.type(within(panel).getByLabelText('Name'), '10 visits')
    await user.selectOptions(within(panel).getByLabelText('Type'), 'punch_card')
    await user.type(within(panel).getByLabelText('Price (PHP)'), '2000')
    await user.click(within(panel).getByRole('checkbox', { name: 'Tennis' }))
    const hours = within(panel).getByLabelText('Free Tennis hours a month')
    await user.clear(hours)
    await user.type(hours, '2.5')
    await user.click(within(panel).getByRole('button', { name: 'Add plan' }))
    await vi.waitFor(() => {
      expect(api.savePlan).toHaveBeenCalledWith(
        'org-a',
        {
          name: '10 visits',
          kind: 'punch_card',
          price: 2000,
          visits: 10,
          validDays: 90,
          description: null,
          features: [{ facilityType: 'tennis', freeHours: 2.5 }],
        },
        undefined,
      )
    })
  })

  it('is read-only for front desk staff', async () => {
    signedInAs('staff')
    api.listPlans.mockResolvedValue([monthly])
    renderApp('/app/club-a/members/plans')
    expect(await screen.findByText('Tennis monthly')).toBeInTheDocument()
    expect(screen.getByText('Tennis (4 free h/month)')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add plan' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Tennis monthly' })).not.toBeInTheDocument()
  })
})

describe('Members', () => {
  it('sells a plan to a member', async () => {
    api.listPlans.mockResolvedValue([monthly])
    api.assignMembership.mockResolvedValue('ms-1')
    const user = userEvent.setup()
    renderApp('/app/club-a/members')
    await user.click(await screen.findByRole('button', { name: 'Open Member 1' }))
    const panel = await screen.findByRole('dialog', { name: 'Member 1' })
    expect(await within(panel).findByText('No memberships yet.')).toBeInTheDocument()
    await user.selectOptions(within(panel).getByLabelText('Plan'), 'plan-1')
    await user.click(within(panel).getByRole('button', { name: 'Add membership' }))
    await vi.waitFor(() => {
      expect(api.assignMembership).toHaveBeenCalledWith(
        'org-a',
        'user-1',
        'plan-1',
        expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      )
    })
  })

  it('filters by membership state from the URL', async () => {
    renderApp('/app/club-a/members?status=active')
    expect(await screen.findByText('No one matches')).toBeInTheDocument()
    expect(screen.getByLabelText('Membership')).toHaveValue('active')
  })
})
