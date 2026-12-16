import { screen, within } from '@testing-library/react'
import { GENERIC_CONFIG } from '@/features/facility-types/config'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as companiesApi from '@/features/companies/api'
import type { Company } from '@/features/companies/api'
import * as usersApi from '@/features/company-users/api'
import type { OrgUser } from '@/features/company-users/api'
import * as typesApi from '@/features/facility-types/api'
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
  return { ...actual, listCompanies: vi.fn(), listTimezones: vi.fn() }
})

vi.mock('@/features/company-users/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/company-users/api')>()
  return {
    ...actual,
    listOrgUsers: vi.fn(),
    getOrgUsage: vi.fn(),
    getOrgLimits: vi.fn(),
    logSupportView: vi.fn(),
    addOrgUser: vi.fn(),
    setMemberRole: vi.fn(),
    setMemberStatus: vi.fn(),
  }
})

vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))

const auth = vi.mocked(authApi)
const companies = vi.mocked(companiesApi)
const users = vi.mocked(usersApi)
const types = vi.mocked(typesApi)

const clubA: Company = {
  id: 'org-a',
  slug: 'club-a',
  name: 'Club A',
  status: 'active',
  paidUntil: null,
  timezone: 'Asia/Manila',
  currency: 'PHP',
  maxUsers: 3,
  usersUsed: 2,
  maxCoaches: null,
  coachesUsed: 0,
  maxCourts: null,
  courtsUsed: 0,
  maxLessonTypes: null,
  lessonTypesUsed: 0,
  enabledFeatures: ['tennis'],
  version: '2026-12-09T00:00:00+00:00',
}

const people: OrgUser[] = [
  {
    userId: 'u1',
    fullName: 'Owner 1',
    email: 'owner1@example.test',
    role: 'owner',
    status: 'active',
  },
  {
    userId: 'u2',
    fullName: 'Member 1',
    email: 'member1@example.test',
    role: 'member',
    status: 'active',
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.fetchMyOrgs.mockResolvedValue([])
  auth.isPlatformAdmin.mockResolvedValue(true)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal2', next: 'aal2' })
  types.listFacilityTypes.mockResolvedValue([
    { key: 'tennis', name: 'Tennis', config: GENERIC_CONFIG },
  ])
  companies.listCompanies.mockResolvedValue([clubA])
  companies.listTimezones.mockResolvedValue(['Asia/Manila'])
  users.logSupportView.mockResolvedValue()
  users.listOrgUsers.mockResolvedValue(people)
  users.getOrgUsage.mockResolvedValue({ used: 2, max: 3 })
  users.getOrgLimits.mockResolvedValue([
    { kind: 'users', used: 2, max: 3 },
    { kind: 'coaches', used: 0, max: 2 },
    { kind: 'courts', used: 4, max: null },
    { kind: 'lesson_types', used: 0, max: null },
  ])
})

describe('CompanyUsersPage', () => {
  it('logs a support visit before listing people with usage', async () => {
    renderApp('/admin/companies/org-a/users')
    expect(await screen.findByRole('heading', { level: 1, name: 'Club A users' })).toBeVisible()
    expect(await screen.findByText('member1@example.test')).toBeVisible()
    expect(users.logSupportView).toHaveBeenCalledWith('org-a', 'Manage company users')
    expect(screen.getByText(/of/, { selector: 'p' })).toHaveTextContent('2 of 3 users')
  })

  it('shows the limit message when the company is full', async () => {
    users.addOrgUser.mockRejectedValue(new usersApi.AddOrgUserError('org_user_limit_reached'))
    const user = userEvent.setup()
    renderApp('/admin/companies/org-a/users')
    await screen.findByText('member1@example.test')
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    const panel = await screen.findByRole('dialog', { name: 'Add a person' })
    await user.type(within(panel).getByLabelText('Full name'), 'Coach 1')
    await user.type(within(panel).getByLabelText('Email'), 'coach1@example.test')
    await user.selectOptions(within(panel).getByLabelText('Role'), 'coach')
    await user.click(within(panel).getByRole('button', { name: 'Add person' }))
    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'This company has reached its 3-user limit.',
    )
    expect(users.addOrgUser).toHaveBeenCalledWith({
      orgId: 'org-a',
      fullName: 'Coach 1',
      email: 'coach1@example.test',
      role: 'coach',
    })
  })

  it('validates the form before calling the server', async () => {
    const user = userEvent.setup()
    renderApp('/admin/companies/org-a/users')
    await screen.findByText('member1@example.test')
    await user.click(screen.getByRole('button', { name: 'Add person' }))
    const panel = await screen.findByRole('dialog', { name: 'Add a person' })
    await user.type(within(panel).getByLabelText('Email'), 'not-an-email')
    await user.click(within(panel).getByRole('button', { name: 'Add person' }))
    expect(await within(panel).findByText('Enter their name.')).toBeVisible()
    expect(within(panel).getByText('Enter an email address like name@example.com.')).toBeVisible()
    expect(users.addOrgUser).not.toHaveBeenCalled()
  })

  it('removes access after confirming', async () => {
    users.setMemberStatus.mockResolvedValue()
    const user = userEvent.setup()
    renderApp('/admin/companies/org-a/users')
    await user.click(await screen.findByRole('button', { name: 'Edit Member 1' }))
    const panel = await screen.findByRole('dialog', { name: 'Edit Member 1' })
    await user.click(within(panel).getByRole('button', { name: 'Remove access' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Remove Member 1’s access?' })
    await user.click(within(confirm).getByRole('button', { name: 'Remove access' }))
    expect(users.setMemberStatus).toHaveBeenCalledWith('org-a', 'u2', 'inactive')
  })

  it('does not show people when the support visit cannot be recorded', async () => {
    users.logSupportView.mockRejectedValue(new Error('boom'))
    renderApp('/admin/companies/org-a/users')
    expect(
      await screen.findByText('Couldn’t open a support visit, so people can’t be shown.'),
    ).toBeVisible()
    expect(users.listOrgUsers).not.toHaveBeenCalled()
  })
})

describe('Support view', () => {
  it('opens the club console read-only, logs the visit and lists staff without an add button', async () => {
    renderApp('/admin/companies/org-a/support/settings/staff')
    expect(await screen.findByText(/Support view, read only\./)).toBeVisible()
    expect(users.logSupportView).toHaveBeenCalledWith('org-a', 'Support view')
    expect(await screen.findByText('owner1@example.test')).toBeVisible()
    expect(screen.queryByRole('button', { name: /add/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Leave support view' })).toHaveAttribute(
      'href',
      '/admin/companies',
    )
  })
})

function asClubRole(role: 'owner' | 'admin' | 'staff') {
  auth.isPlatformAdmin.mockResolvedValue(false)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
  auth.getSession.mockResolvedValue(fakeSession('u1'))
  auth.fetchMyOrgs.mockResolvedValue([
    {
      orgId: 'org-a',
      slug: 'club-a',
      name: 'Club A',
      status: 'active',
      timezone: 'Asia/Manila',
      currency: 'PHP',
      role,
      enabledFeatures: ['tennis'],
    },
  ])
  users.listOrgUsers.mockResolvedValue(people.map((p) => ({ ...p, email: null })))
}

describe('Club console → Staff & roles', () => {
  it('lets the owner add people, without the owner role, and shows the club limits', async () => {
    asClubRole('owner')
    renderApp('/app/club-a/settings/staff')
    expect(await screen.findByText('Member 1')).toBeVisible()
    const paragraph = (text: string) => (_: string, el: Element | null) =>
      el?.tagName === 'P' && el.textContent === text
    expect(await screen.findByText(paragraph('2 of 3 people'))).toBeVisible()
    expect(screen.getByText(paragraph('4 courts and areas · no limit'))).toBeVisible()
    const user = userEvent.setup()
    const [addButton] = screen.getAllByRole('button', { name: 'Add person' })
    if (!addButton) throw new Error('Add person button not found')
    await user.click(addButton)
    const role = await screen.findByLabelText('Role')
    expect(within(role).queryByRole('option', { name: 'Owner' })).not.toBeInTheDocument()
    expect(within(role).getByRole('option', { name: 'Coach' })).toBeInTheDocument()
    expect(users.logSupportView).not.toHaveBeenCalled()
  })

  it('lets the owner edit others but not themselves or another owner', async () => {
    asClubRole('owner')
    renderApp('/app/club-a/settings/staff')
    expect(await screen.findByRole('button', { name: 'Edit Member 1' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Owner 1' })).not.toBeInTheDocument()
  })

  it('shows front desk a read-only list without limits', async () => {
    asClubRole('staff')
    renderApp('/app/club-a/settings/staff')
    expect(await screen.findByText('Member 1')).toBeVisible()
    expect(screen.queryByRole('button', { name: /add/i })).not.toBeInTheDocument()
    expect(screen.queryByText('Club limits')).not.toBeInTheDocument()
    expect(users.getOrgLimits).not.toHaveBeenCalled()
  })
})
