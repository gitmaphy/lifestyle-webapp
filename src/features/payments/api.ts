import { getSupabase } from '@/lib/supabase'

export type PaymentMethod = 'cash' | 'card' | 'ewallet' | 'bank_transfer'
export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'cash',
  'card',
  'ewallet',
  'bank_transfer',
]

export type PaymentState = 'unpaid' | 'part_paid' | 'paid' | 'refund_due' | 'nothing_due'

/** A booking (its whole reservation) or a membership. */
export type PaymentSubject = { kind: 'booking'; id: string } | { kind: 'membership'; id: string }

export type PaymentStatus = {
  subjectId: string
  amountDue: number
  paid: number
  refunded: number
  currency: string
  state: PaymentState
}

export type PaymentEntry = {
  id: string
  kind: 'payment' | 'refund'
  paymentId: string
  amount: number
  currency: string
  method: PaymentMethod | null
  reference: string | null
  reason: string | null
  /** What can still be refunded of a payment; null for a refund entry. */
  refundable: number | null
  recordedBy: string
  createdAt: Date
}

function toState(value: string): PaymentState {
  switch (value) {
    case 'unpaid':
    case 'part_paid':
    case 'paid':
    case 'refund_due':
    case 'nothing_due':
      return value
    default:
      return 'unpaid'
  }
}

/** What is still owed: the amount due minus what was paid and not refunded. */
export function amountOwed(s: PaymentStatus): number {
  return Math.round((s.amountDue - (s.paid - s.refunded)) * 100) / 100
}

/** Payment state of bookings and memberships the caller may see (staff: the club's; members: own). */
export async function getPaymentStates(
  orgId: string,
  ids: { bookingIds?: readonly string[]; membershipIds?: readonly string[] },
): Promise<Map<string, PaymentStatus>> {
  const { data, error } = await getSupabase().rpc('get_payment_states', {
    p_org_id: orgId,
    p_booking_ids: [...(ids.bookingIds ?? [])],
    p_membership_ids: [...(ids.membershipIds ?? [])],
  })
  if (error) throw error
  return new Map(
    data.map((row) => [
      row.subject_id,
      {
        subjectId: row.subject_id,
        amountDue: row.amount_due,
        paid: row.paid,
        refunded: row.refunded,
        currency: row.currency,
        state: toState(row.state),
      },
    ]),
  )
}

/** Payments and refunds of a booking's reservation or a membership, oldest first. Staff only. */
export async function getPaymentHistory(subject: PaymentSubject): Promise<PaymentEntry[]> {
  const { data, error } = await getSupabase().rpc(
    'get_payment_history',
    subject.kind === 'booking' ? { p_booking_id: subject.id } : { p_membership_id: subject.id },
  )
  if (error) throw error
  return data.map((row) => {
    // Generated types mark these non-null; the database returns null where they don't apply.
    const method: unknown = row.method
    const reference: unknown = row.reference
    const reason: unknown = row.reason
    const refundable: unknown = row.refundable
    return {
      id: row.entry_id,
      kind: row.entry_kind === 'refund' ? 'refund' : 'payment',
      paymentId: row.payment_id,
      amount: row.amount,
      currency: row.currency,
      method: typeof method === 'string' ? row.method : null,
      reference: typeof reference === 'string' ? reference : null,
      reason: typeof reason === 'string' ? reason : null,
      refundable: typeof refundable === 'number' ? refundable : null,
      recordedBy: row.recorded_by_name,
      createdAt: new Date(row.created_at),
    }
  })
}

/**
 * Records a payment of the full amount owed. The database works the amount out; `amount` is what
 * the screen showed and is only checked, so a stale screen can't record the wrong figure.
 */
export async function recordPayment(
  subject: PaymentSubject,
  amount: number,
  method: PaymentMethod,
  reference: string,
): Promise<string> {
  const ref = reference.trim()
  const { data, error } = await getSupabase().rpc('record_payment', {
    p_amount: amount,
    p_method: method,
    ...(subject.kind === 'booking'
      ? { p_booking_id: subject.id }
      : { p_membership_id: subject.id }),
    ...(ref ? { p_reference: ref } : {}),
  })
  if (error) throw error
  return data
}

export async function recordRefund(
  paymentId: string,
  amount: number,
  reason: string,
): Promise<string> {
  const { data, error } = await getSupabase().rpc('record_refund', {
    p_payment_id: paymentId,
    p_amount: amount,
    p_reason: reason.trim(),
  })
  if (error) throw error
  return data
}

export function describePaymentError(error: unknown): string {
  const get = (key: string): unknown =>
    typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined
  const code = get('code')
  const hint = get('hint')
  const message = get('message')
  if (code === '42501') return 'You can’t record this. Ask the club’s owner or an admin.'
  if (hint === 'amount_changed' && typeof message === 'string') {
    return `${message} Check it with the customer and try again.`
  }
  if (hint === 'nothing_owed') return 'Nothing is owed any more. Someone may have just recorded it.'
  if (code === '22023' && typeof message === 'string') return message
  return 'Couldn’t record this. Check your connection and try again.'
}
