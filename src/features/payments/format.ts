import { formatMoney } from '@/lib/money'
import { amountOwed, type PaymentMethod, type PaymentStatus } from './api'

export function methodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'Cash'
    case 'card':
      return 'Card at the desk'
    case 'ewallet':
      return 'GCash or e-wallet'
    case 'bank_transfer':
      return 'Bank transfer'
  }
}

/** Short status for staff, with the amount that matters. */
export function paymentStatusText(s: PaymentStatus): string {
  switch (s.state) {
    case 'paid':
      return `Paid · ${formatMoney(s.paid - s.refunded, s.currency)}`
    case 'unpaid':
      return `Not paid · ${formatMoney(amountOwed(s), s.currency)} owed`
    case 'part_paid':
      return `Part paid · ${formatMoney(amountOwed(s), s.currency)} owed`
    case 'refund_due':
      return `Refund due · ${formatMoney(-amountOwed(s), s.currency)}`
    case 'nothing_due':
      return 'Nothing to pay'
  }
}

/** What a member sees next to a booking or membership. */
export function memberPaymentText(s: PaymentStatus): string {
  switch (s.state) {
    case 'paid':
      return 'Paid'
    case 'unpaid':
    case 'part_paid':
      return `${formatMoney(amountOwed(s), s.currency)} to pay at the club`
    case 'refund_due':
      return 'Refund due from the club'
    case 'nothing_due':
      return 'Nothing to pay'
  }
}
