import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as bookingApi from '@/features/booking/api'
import * as typesApi from '@/features/facility-types/api'
import * as settingsApi from '@/features/org-settings/api'
import * as pricingApi from '@/features/pricing/api'
import * as api from '../api'
import type { AppNotification } from '../api'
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
vi.mock('@/features/booking/api', () => ({
  getBookingDay: vi.fn(),
  subscribeAvailability: vi.fn(() => () => undefined),
  createBooking: vi.fn(),
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}))
vi.mock('@/features/org-settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/org-settings/api')>()
  return { ...actual, getOrgSettings: vi.fn() }
})
vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))
vi.mock('@/features/pricing/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/pricing/api')>()
  return { ...actual, getFromPrice: vi.fn() }
})

const auth = vi.mocked(authApi)
const notifications = vi.mocked(api)

function note(id: string, extra: Partial<AppNotification> = {}): AppNotification {
  return {
    id,
    kind: 'booking_confirmed',
    createdAt: new Date(Date.now() - 5 * 60_000),
    read: false,
    courtName: 'Court 1',
    start: new Date('2026-12-11T01:00:00Z'),
    end: new Date('2026-12-11T02:00:00Z'),
    slotCount: 1,
    byStaff: false,
    planName: null,
    endsOn: null,
    dueOn: null,
    daysLeft: null,
    ...extra,
  }
}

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
      enabledFeatures: ['pickleball'],
    },
  ])
  const config = { resource: { singular: 'Court', plural: 'Courts' }, attributes: [] }
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    { key: 'pickleball', name: 'Pickleball', config },
  ])
  vi.mocked(pricingApi).getFromPrice.mockResolvedValue(265)
  vi.mocked(bookingApi).getMyBookings.mockResolvedValue([])
  vi.mocked(settingsApi).getOrgSettings.mockResolvedValue({
    orgId: 'org-a',
    brandColor: null,
    logoPath: null,
    logoUrl: null,
    advanceDays: 14,
    cancelCutoffHours: 24,
    maxHoursPerDay: 2,
    multiDayEnabled: false,
    pendingHoldMinutes: 10,
    version: 'v1',
  })
})

describe('Notifications bell', () => {
  it('shows the unread count, the list, and opens My bookings when one is chosen', async () => {
    const user = userEvent.setup()
    notifications.getMyNotifications.mockResolvedValue([
      note('n-1', { slotCount: 2 }),
      note('n-2', { kind: 'booking_cancelled', byStaff: true, read: true }),
    ])
    renderApp('/c/club-a/book')
    await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }))
    const menu = screen.getByRole('menu')
    expect(
      within(menu).getByText('Court 1, Fri, Dec 11, 9:00 → 10:00 AM and 1 more'),
    ).toBeInTheDocument()
    expect(within(menu).getByText('The club cancelled your booking')).toBeInTheDocument()
    await user.click(
      within(menu).getByRole('menuitem', { name: /^Booking confirmed, unread\. Court 1/ }),
    )
    expect(notifications.markNotificationsRead).toHaveBeenCalledWith('org-a', ['n-1'])
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My bookings' }),
    ).toBeInTheDocument()
  })

  it('marks all as read and shows an empty state', async () => {
    const user = userEvent.setup()
    notifications.getMyNotifications.mockResolvedValue([note('n-1'), note('n-3')])
    renderApp('/c/club-a/book')
    await user.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }))
    notifications.getMyNotifications.mockResolvedValue([])
    await user.click(screen.getByRole('menuitem', { name: 'Mark all as read' }))
    expect(notifications.markNotificationsRead).toHaveBeenCalledWith('org-a', undefined)
    await user.keyboard('{Escape}')
    await user.click(await screen.findByRole('button', { name: 'Notifications' }))
    expect(screen.getByText(/No notifications yet/)).toBeInTheDocument()
  })

  it('announces a new notification that arrives live', async () => {
    let push: () => void = () => undefined
    notifications.subscribeNotifications.mockImplementation((_user, onNew) => {
      push = onNew
      return () => undefined
    })
    notifications.getMyNotifications.mockResolvedValue([])
    renderApp('/c/club-a/book')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Notifications' }))
    expect(await screen.findByText(/No notifications yet/)).toBeInTheDocument()
    await user.keyboard('{Escape}')
    notifications.getMyNotifications.mockResolvedValue([note('n-9', { kind: 'booking_reminder' })])
    act(() => {
      push()
    })
    expect(notifications.subscribeNotifications).toHaveBeenCalled()
    expect(
      await screen.findByRole('button', { name: 'Notifications, 1 unread' }),
    ).toBeInTheDocument()
    expect(screen.getByText('New notification: Starts at 9:00 AM')).toBeInTheDocument()
  })
})
