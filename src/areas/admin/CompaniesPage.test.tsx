import { screen, within } from '@testing-library/react'
import { GENERIC_CONFIG } from '@/features/facility-types/config'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as companiesApi from '@/features/companies/api'
import type { Company } from '@/features/companies/api'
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
  return {
    ...actual,
    listCompanies: vi.fn(),
    listTimezones: vi.fn(),
    upsertCompany: vi.fn(),
    setCompanyStatus: vi.fn(),
  }
})

vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))

const auth = vi.mocked(authApi)
const companies = vi.mocked(companiesApi)
const types = vi.mocked(typesApi)

function company(overrides: Partial<Company>): Company {
  return {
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
    enabledFeatures: ['tennis', 'pickleball'],
    version: '2026-12-09T00:00:00+00:00',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.fetchMyOrgs.mockResolvedValue([])
  auth.isPlatformAdmin.mockResolvedValue(true)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal2', next: 'aal2' })
  types.listFacilityTypes.mockResolvedValue([
    { key: 'gym', name: 'Gym', config: GENERIC_CONFIG },
    { key: 'tennis', name: 'Tennis', config: GENERIC_CONFIG },
    { key: 'pickleball', name: 'Pickleball', config: GENERIC_CONFIG },
  ])
  companies.listTimezones.mockResolvedValue(['Asia/Manila', 'UTC'])
})

const bodyRows = () =>
  within(screen.getByRole('table', { name: 'Companies' }))
    .getAllByRole('row')
    .slice(1)

describe('CompaniesPage', () => {
  it('lists companies with features, users and status', async () => {
    companies.listCompanies.mockResolvedValue([
      company({}),
      company({
        id: 'org-b',
        slug: 'club-b',
        name: 'Club B',
        status: 'suspended',
        maxUsers: null,
        usersUsed: 7,
        enabledFeatures: [],
      }),
    ])
    renderApp('/admin/companies')
    expect(await screen.findByRole('heading', { level: 1, name: 'Companies' })).toBeInTheDocument()
    const [rowA, rowB] = await screen.findAllByRole('row').then(() => bodyRows())
    expect(rowA).toHaveTextContent('Tennis, Pickleball')
    expect(rowA).toHaveTextContent('3 / 20')
    expect(rowB).toHaveTextContent('Suspended')
    expect(rowB).toHaveTextContent('7 / No limit')
    expect(rowB).toHaveTextContent('None')
  })

  it('filters by status and keeps the filter in the URL', async () => {
    companies.listCompanies.mockResolvedValue([
      company({}),
      company({ id: 'org-b', slug: 'club-b', name: 'Club B', status: 'archived' }),
    ])
    const { router } = renderApp('/admin/companies')
    const user = userEvent.setup()
    await user.selectOptions(await screen.findByLabelText('Status'), 'archived')
    expect(bodyRows()).toHaveLength(1)
    expect(bodyRows()[0]).toHaveTextContent('Club B')
    expect(router.state.location.search).toBe('?status=archived')
  })

  it('shows an empty state with a create action', async () => {
    companies.listCompanies.mockResolvedValue([])
    renderApp('/admin/companies')
    expect(await screen.findByText('No companies yet')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'New company' })).toHaveLength(2)
  })

  it('shows an error with retry when companies fail to load', async () => {
    companies.listCompanies.mockRejectedValueOnce(new Error('offline'))
    renderApp('/admin/companies')
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load companies.')
    companies.listCompanies.mockResolvedValue([company({})])
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('club-a')).toBeInTheDocument()
  })

  it('explains why editing is unavailable when the feature list fails', async () => {
    companies.listCompanies.mockResolvedValue([company({})])
    types.listFacilityTypes.mockRejectedValue(new Error('offline'))
    renderApp('/admin/companies')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t load the feature list or time zones',
    )
    expect(screen.getByRole('button', { name: 'Edit Club A' })).toBeDisabled()
  })

  it('opens the edit panel for a company', async () => {
    companies.listCompanies.mockResolvedValue([company({})])
    renderApp('/admin/companies')
    const user = userEvent.setup()
    const edit = await screen.findByRole('button', { name: 'Edit Club A' })
    await vi.waitFor(() => {
      expect(edit).toBeEnabled()
    })
    await user.click(edit)
    const panel = await screen.findByRole('dialog', { name: 'Edit Club A' })
    expect(within(panel).getByRole('group', { name: 'Features' })).toBeInTheDocument()
    expect(within(panel).getByLabelText('Tennis')).toBeChecked()
    expect(within(panel).getByLabelText('Gym')).not.toBeChecked()
  })

  it('shows copyable member and staff links for a company', async () => {
    companies.listCompanies.mockResolvedValue([company({})])
    renderApp('/admin/companies')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Links for Club A' }))
    const dialog = await screen.findByRole('dialog', { name: 'Links for Club A' })
    expect(within(dialog).getByLabelText('Member app')).toHaveValue(
      `${window.location.origin}/c/club-a`,
    )
    expect(within(dialog).getByLabelText('Staff console')).toHaveValue(
      `${window.location.origin}/app/club-a`,
    )
  })
})
