import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as staffApi from '@/features/booking/staff-api'
import type { StaffSlot } from '@/features/booking/staff-api'
import { shiftDate } from '@/features/booking/grid'
import * as facilitiesApi from '@/features/facilities/api'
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
vi.mock('@/features/booking/api', () => ({
  getBookingDay: vi.fn(),
  subscribeAvailability: vi.fn(() => () => undefined),
  createBooking: vi.fn(),
  getMyBookings: vi.fn(),
  cancelBooking: vi.fn(),
}))
vi.mock('@/features/booking/staff-api', () => ({
  getStaffBookingDay: vi.fn(),
  findMembers: vi.fn(),
  staffCreateBooking: vi.fn(),
  moveBooking: vi.fn(),
}))
vi.mock('@/features/facilities/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/facilities/api')>()
  return { ...actual, addBlock: vi.fn() }
})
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
const staff = vi.mocked(staffApi)
const tz = 'Asia/Manila'
const tomorrow = shiftDate(clubToday(tz), 1)

function slot(court: number, hour: number, extra: Partial<StaffSlot> = {}): StaffSlot {
  const hh = String(hour).padStart(2, '0')
  const next = String(hour + 1).padStart(2, '0')
  return {
    resourceId: `court-${String(court)}`,
    resourceName: `Court ${String(court)}`,
    facilityId: 'fac-1',
    facilityName: 'Hall',
    start: clubTimeToDate(tomorrow, `${hh}:00`, tz) ?? new Date(),
    end: clubTimeToDate(tomorrow, `${next}:00`, tz) ?? new Date(),
    price: null,
    state: 'available',
    bookingId: null,
    bookedFor: null,
    walkIn: false,
    blockReason: null,
    ...extra,
  }
}

function asRole(role: 'owner' | 'staff') {
  auth.fetchMyOrgs.mockResolvedValue([
    {
      orgId: 'org-a',
      slug: 'club-a',
      name: 'Club A',
      status: 'active',
      timezone: tz,
      currency: 'PHP',
      role,
      enabledFeatures: ['pickleball'],
    },
  ])
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.isPlatformAdmin.mockResolvedValue(false)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
  asRole('owner')
  const config = { resource: { singular: 'Court', plural: 'Courts' }, attributes: [] }
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    { key: 'pickleball', name: 'Pickleball', config },
  ])
  vi.mocked(pricingApi).getFromPrice.mockResolvedValue(265)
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
  staff.getStaffBookingDay.mockResolvedValue([
    slot(1, 9),
    slot(2, 9, { state: 'booked', bookingId: 'b-1', bookedFor: 'Member One' }),
    slot(1, 10, { state: 'booked', bookingId: 'b-2', bookedFor: 'Guest Player', walkIn: true }),
    slot(2, 10, { state: 'blocked', blockReason: 'Resurfacing' }),
  ])
})

describe('Staff bookings calendar', () => {
  it('shows who booked each time, walk-ins and block reasons', async () => {
    renderApp(`/app/club-a/bookings?date=${tomorrow}`)
    const grid = await screen.findByRole('table')
    expect(within(grid).getByText('Member One')).toBeInTheDocument()
    expect(
      within(grid).getByRole('button', {
        name: 'Court 1, 10:00 to 11:00 AM, booked by Guest Player (walk-in)',
      }),
    ).toBeInTheDocument()
    expect(
      within(grid).getByRole('button', { name: 'Court 2, 10:00 to 11:00 AM, closed: Resurfacing' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(within(grid).queryByText('₱265')).not.toBeInTheDocument()
    expect(staff.getStaffBookingDay).toHaveBeenCalledWith('org-a', 'pickleball', tomorrow)
  })

  it('books a free time for a walk-in by name', async () => {
    const user = userEvent.setup()
    staff.staffCreateBooking.mockResolvedValue('g-1')
    renderApp(`/app/club-a/bookings?date=${tomorrow}`)
    await user.click(await screen.findByRole('button', { name: /Court 1, 9:00 to 10:00 AM, free/ }))
    const panel = screen.getByRole('dialog', { name: 'Book Court 1' })
    await user.click(within(panel).getByRole('radio', { name: 'A walk-in (no account)' }))
    expect(within(panel).getByRole('button', { name: 'Book' })).toBeDisabled()
    await user.type(within(panel).getByLabelText('Walk-in’s name'), 'Guest Two')
    await user.click(within(panel).getByRole('button', { name: 'Book' }))
    expect(staff.staffCreateBooking).toHaveBeenCalledWith(
      'org-a',
      [expect.objectContaining({ resourceId: 'court-1' })],
      { kind: 'walk-in', name: 'Guest Two' },
    )
    expect(await screen.findByText(/^Booked Court 1/)).toBeInTheDocument()
  })

  it('finds a member and books for them; shows the reason when a rule refuses', async () => {
    const user = userEvent.setup()
    staff.findMembers.mockResolvedValue([
      { userId: 'u-2', name: 'Member Two', email: 'member2@example.test' },
    ])
    staff.staffCreateBooking.mockRejectedValue({
      message: 'Slot 1 was just booked by someone else.',
      hint: 'slot_taken',
    })
    renderApp(`/app/club-a/bookings?date=${tomorrow}`)
    await user.click(await screen.findByRole('button', { name: /Court 1, 9:00 to 10:00 AM, free/ }))
    const panel = screen.getByRole('dialog', { name: 'Book Court 1' })
    await user.type(within(panel).getByRole('searchbox', { name: 'Find a member' }), 'mem')
    await user.click(await within(panel).findByRole('radio', { name: /Member Two/ }))
    await user.click(within(panel).getByRole('button', { name: 'Book' }))
    expect(staff.findMembers).toHaveBeenLastCalledWith('org-a', 'mem')
    expect(staff.staffCreateBooking).toHaveBeenCalledWith('org-a', expect.any(Array), {
      kind: 'member',
      userId: 'u-2',
    })
    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'This time was just booked by someone else. Nothing changed.',
    )
  })

  it('moves a booking to a free time', async () => {
    const user = userEvent.setup()
    staff.moveBooking.mockResolvedValue('g-2')
    renderApp(`/app/club-a/bookings?date=${tomorrow}`)
    await user.click(await screen.findByRole('button', { name: /booked by Member One/ }))
    const panel = screen.getByRole('dialog', { name: 'Member One' })
    await user.selectOptions(
      within(panel).getByLabelText('New court and time'),
      within(panel).getByRole('option', { name: 'Court 1 · 9:00 → 10:00 AM' }),
    )
    await user.click(within(panel).getByRole('button', { name: 'Move booking' }))
    expect(staff.moveBooking).toHaveBeenCalledWith(
      'b-1',
      expect.objectContaining({ resourceId: 'court-1' }),
    )
    expect(await screen.findByText('Moved to Court 1, 9:00 → 10:00 AM')).toBeInTheDocument()
  })

  it('lets owners block a free time; front desk can’t', async () => {
    const user = userEvent.setup()
    vi.mocked(facilitiesApi).addBlock.mockResolvedValue()
    renderApp(`/app/club-a/bookings?date=${tomorrow}`)
    await user.click(await screen.findByRole('button', { name: /Court 1, 9:00 to 10:00 AM, free/ }))
    const panel = screen.getByRole('dialog', { name: 'Book Court 1' })
    await user.type(within(panel).getByLabelText('Reason'), 'Net repair')
    await user.click(within(panel).getByRole('button', { name: 'Block time' }))
    expect(vi.mocked(facilitiesApi).addBlock).toHaveBeenCalledWith(
      { id: 'court-1', orgId: 'org-a' },
      expect.any(Date),
      expect.any(Date),
      'Net repair',
    )
  })

  it('hides blocking from front desk', async () => {
    asRole('staff')
    const user = userEvent.setup()
    renderApp(`/app/club-a/bookings?date=${tomorrow}`)
    await user.click(await screen.findByRole('button', { name: /Court 1, 9:00 to 10:00 AM, free/ }))
    const panel = screen.getByRole('dialog', { name: 'Book Court 1' })
    expect(within(panel).queryByRole('button', { name: 'Block time' })).not.toBeInTheDocument()
  })
})
