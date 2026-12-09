import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as bookingApi from '@/features/booking/api'
import type { DaySlot } from '@/features/booking/api'
import { shiftDate } from '@/features/booking/grid'
import * as typesApi from '@/features/facility-types/api'
import * as settingsApi from '@/features/org-settings/api'
import * as pricingApi from '@/features/pricing/api'
import { clubTimeToDate, clubToday } from '@/lib/zoned-time'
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
vi.mock('@/features/booking/api', () => ({ getBookingDay: vi.fn() }))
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
const booking = vi.mocked(bookingApi)
const tz = 'Asia/Manila'
const tomorrow = shiftDate(clubToday(tz), 1)

function slot(court: number, hour: number, state: DaySlot['state'] = 'available'): DaySlot {
  const hh = String(hour).padStart(2, '0')
  const next = String(hour + 1).padStart(2, '0')
  return {
    resourceId: `court-${String(court)}`,
    resourceName: `Court ${String(court)}`,
    facilityId: 'fac-1',
    facilityName: 'Hall',
    start: clubTimeToDate(tomorrow, `${hh}:00`, tz) ?? new Date(),
    end: clubTimeToDate(tomorrow, `${next}:00`, tz) ?? new Date(),
    price: 265,
    state,
  }
}

function settings(multiDayEnabled = false) {
  vi.mocked(settingsApi).getOrgSettings.mockResolvedValue({
    orgId: 'org-a',
    brandColor: null,
    logoPath: null,
    logoUrl: null,
    advanceDays: 14,
    cancelCutoffHours: 24,
    maxHoursPerDay: 2,
    multiDayEnabled,
    pendingHoldMinutes: 10,
    version: 'v1',
  })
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
      timezone: tz,
      currency: 'PHP',
      role: 'member',
      enabledFeatures: ['pickleball', 'tennis'],
    },
  ])
  const config = { resource: { singular: 'Court', plural: 'Courts' }, attributes: [] }
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    { key: 'pickleball', name: 'Pickleball', config },
    { key: 'tennis', name: 'Tennis', config },
  ])
  vi.mocked(pricingApi).getFromPrice.mockResolvedValue(265)
  settings()
  booking.getBookingDay.mockResolvedValue([
    slot(1, 6),
    slot(2, 6),
    slot(1, 9),
    slot(2, 9, 'booked'),
    slot(1, 10, 'blocked'),
    slot(2, 10),
  ])
})

describe('Book tab', () => {
  it('shows the grid by part of day with named cells in every state', async () => {
    renderApp(`/c/club-a/book?date=${tomorrow}`)
    const grid = await screen.findByRole('table')
    expect(within(grid).getByRole('columnheader', { name: /Court 1/ })).toBeInTheDocument()
    expect(within(grid).getByRole('columnheader', { name: 'Early Morning' })).toBeInTheDocument()
    expect(within(grid).getByRole('columnheader', { name: 'Morning' })).toBeInTheDocument()
    expect(
      within(grid).getByRole('button', { name: 'Court 2, 9:00 to 10:00 AM, booked' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(within(grid).getByText('Booked')).toBeInTheDocument()
    expect(
      within(grid).getByRole('button', {
        name: 'Court 1, 10:00 to 11:00 AM, closed for maintenance',
      }),
    ).toBeInTheDocument()
    expect(within(grid).getAllByText('₱265')).toHaveLength(3)
    expect(screen.getByRole('radio', { name: /Pickleball Court/ })).toBeChecked()
    expect(screen.getAllByText('from ₱265/hr')).toHaveLength(2)
    expect(booking.getBookingDay).toHaveBeenCalledWith('org-a', 'pickleball', tomorrow)
  })

  it('moves with the arrow keys and selects with Enter, skipping booked cells', async () => {
    const user = userEvent.setup()
    renderApp(`/c/club-a/book?date=${tomorrow}`)
    const first = await screen.findByRole('button', {
      name: 'Court 1, 6:00 to 7:00 AM, ₱265, available',
    })
    expect(first).toHaveAttribute('tabindex', '0')
    await user.click(first)
    expect(first).toHaveAttribute('aria-pressed', 'true')
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: /Court 2, 6:00 to 7:00 AM/ })).toHaveFocus()
    await user.keyboard('{ArrowDown}{Enter}')
    const booked = screen.getByRole('button', { name: 'Court 2, 9:00 to 10:00 AM, booked' })
    expect(booked).toHaveFocus()
    expect(booked).not.toHaveAttribute('aria-pressed')
    await user.keyboard('{ArrowDown} ')
    expect(
      screen.getByRole('button', { name: /Court 2, 10:00 to 11:00 AM, ₱265, selected/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('2 slots · ₱530.00')
    await user.click(screen.getByRole('button', { name: 'Clear selection' }))
    expect(screen.queryByText('2 slots')).not.toBeInTheDocument()
  })

  it('keeps dates inside the booking window', async () => {
    const user = userEvent.setup()
    renderApp('/c/club-a/book?date=1999-01-01')
    expect(await screen.findByText('Today')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous day' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    expect(screen.queryByText('Today')).not.toBeInTheDocument()
    expect(booking.getBookingDay).toHaveBeenLastCalledWith('org-a', 'pickleball', tomorrow)
  })

  it('stops at the last day members can book', async () => {
    renderApp('/c/club-a/book?date=2999-01-01')
    await screen.findByRole('table')
    expect(booking.getBookingDay).toHaveBeenCalledWith(
      'org-a',
      'pickleball',
      shiftDate(clubToday(tz), 14),
    )
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()
  })

  it('switches court type and shows the multi-day banner when the club allows it', async () => {
    settings(true)
    const user = userEvent.setup()
    renderApp(`/c/club-a/book?date=${tomorrow}`)
    expect(await screen.findByText('Multi-day booking is on')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Tennis Court/ }))
    expect(booking.getBookingDay).toHaveBeenLastCalledWith('org-a', 'tennis', tomorrow)
  })

  it('removes a selected slot that someone else takes', async () => {
    const user = userEvent.setup()
    renderApp(`/c/club-a/book?date=${tomorrow}`)
    await user.click(await screen.findByRole('button', { name: /Court 2, 10:00 to 11:00 AM/ }))
    expect(screen.getByRole('status')).toHaveTextContent('1 slot')
    booking.getBookingDay.mockResolvedValue([slot(1, 6), slot(2, 10, 'booked')])
    await user.click(screen.getByRole('button', { name: 'Next day' }))
    await user.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(await screen.findByText(/was just taken, so we removed it/)).toBeInTheDocument()
    expect(screen.queryByText('1 slot')).not.toBeInTheDocument()
  })
})
