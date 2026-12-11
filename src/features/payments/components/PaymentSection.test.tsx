import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as paymentsApi from '../api'
import type { PaymentEntry, PaymentStatus } from '../api'
import { PaymentSection } from './PaymentSection'

vi.mock('../permissions', () => ({
  useCanRecordPayments: vi.fn(() => true),
  useCanRefund: vi.fn(() => true),
}))

const api = vi.mocked(paymentsApi)

function status(over: Partial<PaymentStatus>): PaymentStatus {
  return {
    subjectId: 'b1',
    amountDue: 500,
    paid: 0,
    refunded: 0,
    currency: 'PHP',
    state: 'unpaid',
    ...over,
  }
}
const payment: PaymentEntry = {
  id: 'p1',
  kind: 'payment',
  paymentId: 'p1',
  amount: 500,
  currency: 'PHP',
  method: 'cash',
  reference: 'OR-1',
  reason: null,
  refundable: 500,
  recordedBy: 'Front desk',
  createdAt: new Date('2026-12-10T03:00:00Z'),
}

function renderSection(onRequest = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <PaymentSection
        orgId="org-1"
        timeZone="Asia/Manila"
        subject={{ kind: 'booking', id: 'b1' }}
        what="Member 1, Court 1"
        onRequest={onRequest}
      />
    </QueryClientProvider>,
  )
  return onRequest
}

describe('PaymentSection', () => {
  beforeEach(() => {
    api.getPaymentHistory.mockResolvedValue([])
  })

  it('records the full amount owed after choosing how they paid', async () => {
    api.getPaymentStates.mockResolvedValue(new Map([['b1', status({})]]))
    const onRequest = renderSection()
    expect(await screen.findByText('Not paid · ₱500.00 owed')).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Record ₱500.00 payment' }))
    expect(screen.getByLabelText('How they paid')).toHaveAccessibleDescription(
      'Choose how they paid.',
    )
    expect(onRequest).not.toHaveBeenCalled()
    await user.selectOptions(screen.getByLabelText('How they paid'), 'ewallet')
    await user.type(screen.getByLabelText('Reference (optional)'), 'GC-9')
    await user.click(screen.getByRole('button', { name: 'Record ₱500.00 payment' }))
    expect(onRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'payment',
        amount: 500,
        method: 'ewallet',
        reference: 'GC-9',
      }),
    )
  })

  it('offers a refund of what is due, never more than was paid, with a reason', async () => {
    api.getPaymentStates.mockResolvedValue(
      new Map([['b1', status({ amountDue: 0, paid: 500, state: 'refund_due' })]]),
    )
    api.getPaymentHistory.mockResolvedValue([payment])
    const onRequest = renderSection()
    expect(await screen.findByText('Refund due · ₱500.00')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Record .* payment/ })).not.toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Refund…' }))
    const amount = screen.getByLabelText('Refund amount')
    expect(amount).toHaveValue('500')
    await user.clear(amount)
    await user.type(amount, '600')
    await user.click(screen.getByRole('button', { name: 'Review refund' }))
    expect(amount).toHaveAccessibleDescription(/A refund can be up to ₱500.00/)
    expect(screen.getByLabelText('Reason')).toHaveAccessibleDescription(
      'Give a reason for the refund.',
    )
    await user.clear(amount)
    await user.type(amount, '250.50')
    await user.type(screen.getByLabelText('Reason'), 'Rain')
    await user.click(screen.getByRole('button', { name: 'Review refund' }))
    expect(onRequest).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'refund', paymentId: 'p1', amount: 250.5, reason: 'Rain' }),
    )
  })
})
