import { describe, expect, it } from 'vitest'
import type { PaymentStatus } from './api'
import { memberPaymentText, paymentStatusText } from './format'

const base: PaymentStatus = {
  subjectId: 'x',
  amountDue: 530,
  paid: 0,
  refunded: 0,
  currency: 'PHP',
  state: 'unpaid',
}

describe('payment status text', () => {
  it('says what is owed, paid or due back', () => {
    expect(paymentStatusText(base)).toBe('Not paid · ₱530.00 owed')
    expect(paymentStatusText({ ...base, paid: 530, state: 'paid' })).toBe('Paid · ₱530.00')
    expect(paymentStatusText({ ...base, paid: 530, refunded: 200, state: 'part_paid' })).toBe(
      'Part paid · ₱200.00 owed',
    )
    expect(paymentStatusText({ ...base, amountDue: 0, paid: 530, state: 'refund_due' })).toBe(
      'Refund due · ₱530.00',
    )
  })
  it('tells members plainly', () => {
    expect(memberPaymentText(base)).toBe('₱530.00 to pay at the club')
    expect(memberPaymentText({ ...base, paid: 530, state: 'paid' })).toBe('Paid')
  })
})
