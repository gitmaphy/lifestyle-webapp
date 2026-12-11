import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import * as subsApi from '@/features/subscriptions/api'
import type { BillingRow } from '@/features/subscriptions/api'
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

const auth = vi.mocked(authApi)
const subs = vi.mocked(subsApi)

function row(overrides: Partial<BillingRow>): BillingRow {
  return {
    orgId: 'org-a',
    slug: 'club-a',
    name: 'Club A',
    status: 'active',
    planId: 'plan-1',
    planName: 'Basic',
    price: 1500,
    currency: 'PHP',
    billingCycle: 'monthly',
    paidUntil: '2026-12-31',
    daysLeft: 20,
    lastPaidOn: '2026-12-01',
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.fetchMyOrgs.mockResolvedValue([])
  auth.isPlatformAdmin.mockResolvedValue(true)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal2', next: 'aal2' })
  subs.listPlans.mockResolvedValue([
    {
      id: 'plan-1',
      name: 'Basic',
      description: null,
      price: 1500,
      currency: 'PHP',
      billingCycle: 'monthly',
      active: true,
    },
  ])
  subs.getBillingSettings.mockResolvedValue({ autoSuspend: false, graceDays: 7 })
  subs.listPayments.mockResolvedValue([])
})

describe('SubscriptionsPage', () => {
  it('shows each company’s plan and payment state, and flags overdue ones', async () => {
    subs.getBillingOverview.mockResolvedValue([
      row({}),
      row({ orgId: 'org-b', name: 'Club B', paidUntil: '2026-12-01', daysLeft: -5 }),
    ])
    renderApp('/admin/subscriptions')
    const table = await screen.findByRole('table', { name: 'Company subscriptions' })
    expect(within(table).getByText('Paid')).toBeInTheDocument()
    expect(within(table).getByText('5 days overdue')).toBeInTheDocument()
    expect(screen.getByText('1 company is overdue and still active.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Suspend Club B' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Suspend Club A' })).not.toBeInTheDocument()
  })

  it('records a payment for the plan price and shows the new paid-until date', async () => {
    subs.getBillingOverview.mockResolvedValue([row({})])
    subs.recordPayment.mockResolvedValue('2027-01-31')
    renderApp('/admin/subscriptions')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Billing for Club A' }))
    const panel = await screen.findByRole('dialog', { name: 'Billing for Club A' })
    expect(within(panel).getByText(/Covers Jan 1, 2027 to Jan 31, 2027/)).toBeInTheDocument()
    await user.type(within(panel).getByLabelText('Reference'), 'BT-123')
    await user.click(within(panel).getByRole('button', { name: 'Record payment' }))
    await vi.waitFor(() => {
      expect(subs.recordPayment).toHaveBeenCalledWith(
        expect.objectContaining({ orgId: 'org-a', method: 'bank_transfer', reference: 'BT-123' }),
      )
    })
  })

  it('asks for a plan before a payment can be recorded', async () => {
    subs.getBillingOverview.mockResolvedValue([
      row({ planId: null, planName: null, price: null, currency: null, billingCycle: null }),
    ])
    renderApp('/admin/subscriptions')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Billing for Club A' }))
    const panel = await screen.findByRole('dialog', { name: 'Billing for Club A' })
    expect(within(panel).getByText('Choose a plan before recording a payment.')).toBeInTheDocument()
    expect(within(panel).queryByRole('button', { name: 'Record payment' })).not.toBeInTheDocument()
  })
})
