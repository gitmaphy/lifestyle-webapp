import { screen, within } from '@testing-library/react'
import { GENERIC_CONFIG } from '@/features/facility-types/config'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import type { MyOrg } from '@/features/auth/routing'
import * as settingsApi from '@/features/org-settings/api'
import type { OrgSettings } from '@/features/org-settings/api'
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

vi.mock('@/features/org-settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/org-settings/api')>()
  return {
    ...actual,
    getOrgSettings: vi.fn(),
    updateBranding: vi.fn(),
    updateBookingRules: vi.fn(),
    uploadLogo: vi.fn(),
    removeLogo: vi.fn(),
  }
})

vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))

const auth = vi.mocked(authApi)
const settingsMock = vi.mocked(settingsApi)

const settings: OrgSettings = {
  orgId: 'org-a',
  brandColor: null,
  logoPath: null,
  logoUrl: null,
  advanceDays: 14,
  cancelCutoffHours: 24,
  maxHoursPerDay: 2,
  multiDayEnabled: false,
  pendingHoldMinutes: 10,
  version: '2026-12-09T00:00:00+00:00',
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
      enabledFeatures: ['tennis'],
    },
  ])
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.isPlatformAdmin.mockResolvedValue(false)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    { key: 'tennis', name: 'Tennis', config: GENERIC_CONFIG },
  ])
  settingsMock.getOrgSettings.mockResolvedValue(settings)
  signedInAs('owner')
})

// The first Save belongs to Club details (Appearance has its own).
const clubDetailsSave = () => {
  const [first] = screen.getAllByRole('button', { name: 'Save changes' })
  if (!first) throw new Error('no save button')
  return first
}

describe('General settings', () => {
  it('lets the owner change the name and brand colour, warning when the colour is adjusted', async () => {
    settingsMock.updateBranding.mockResolvedValue('2026-12-09T01:00:00+00:00')
    const user = userEvent.setup()
    renderApp('/app/club-a/settings')
    const name = await screen.findByLabelText('Club name')
    await user.clear(name)
    await user.type(name, 'Club A Sports')
    const colour = screen.getByLabelText('Brand colour')
    await user.type(colour, '#FFE600')
    expect(await screen.findByRole('status')).toHaveTextContent(/To keep text readable we’ll use/)
    await user.click(clubDetailsSave())
    expect(settingsMock.updateBranding).toHaveBeenCalledWith('org-a', {
      name: 'Club A Sports',
      brandColor: '#ffe600',
      logoPath: null,
      expectedVersion: settings.version,
    })
  })

  it('rejects a colour that is not a colour code', async () => {
    const user = userEvent.setup()
    renderApp('/app/club-a/settings')
    await user.type(await screen.findByLabelText('Brand colour'), 'green')
    await user.click(clubDetailsSave())
    expect(await screen.findByText('Use a colour code like #2563EB.')).toBeVisible()
    expect(settingsMock.updateBranding).not.toHaveBeenCalled()
  })

  it('shows a clear message when someone else saved first', async () => {
    settingsMock.updateBranding.mockRejectedValue({ code: '40001' })
    const user = userEvent.setup()
    renderApp('/app/club-a/settings')
    await user.type(await screen.findByLabelText('Brand colour'), '#16A34A')
    await user.click(clubDetailsSave())
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Someone else changed these settings/,
    )
  })

  it('is read-only for staff', async () => {
    signedInAs('staff')
    renderApp('/app/club-a/settings')
    expect(await screen.findByLabelText('Club name')).toHaveAttribute('readonly')
    expect(screen.getByText('Only the club’s owner or admins can change these.')).toBeVisible()
    expect(screen.queryByRole('button', { name: /Upload logo/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Upload logo')).not.toBeInTheDocument()
    // Only the device's own Appearance panel can be saved.
    expect(screen.getAllByRole('button', { name: 'Save changes' })).toHaveLength(1)
  })
})

describe('Booking rules', () => {
  it('validates ranges and saves', async () => {
    settingsMock.updateBookingRules.mockResolvedValue('2026-12-09T01:00:00+00:00')
    const user = userEvent.setup()
    renderApp('/app/club-a/settings/booking')
    const window = await screen.findByLabelText('Booking window')
    await user.clear(window)
    await user.type(window, '400')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByText('Use 365 days or fewer.')).toBeVisible()
    expect(settingsMock.updateBookingRules).not.toHaveBeenCalled()

    await user.clear(window)
    await user.type(window, '30')
    await user.click(screen.getByRole('switch', { name: 'Multi-day booking' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(settingsMock.updateBookingRules).toHaveBeenCalledWith('org-a', {
      advanceDays: 30,
      cancelCutoffHours: 24,
      maxHoursPerDay: 2,
      multiDayEnabled: true,
      pendingHoldMinutes: 10,
      expectedVersion: settings.version,
    })
  })

  it('is listed in the settings nav', async () => {
    renderApp('/app/club-a/settings')
    const nav = await screen.findByRole('navigation', { name: /Settings/ })
    expect(within(nav).getByRole('link', { name: 'Booking rules' })).toHaveAttribute(
      'href',
      '/app/club-a/settings/booking',
    )
  })
})
