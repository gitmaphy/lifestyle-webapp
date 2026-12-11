import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  getPaymentHistory,
  getPaymentStates,
  recordPayment,
  recordRefund,
  type PaymentMethod,
  type PaymentSubject,
} from './api'

export const paymentKeys = {
  all: (orgId: string) => ['payments', orgId] as const,
  states: (orgId: string, bookingIds: readonly string[], membershipIds: readonly string[]) =>
    ['payments', orgId, 'states', [...bookingIds].sort(), [...membershipIds].sort()] as const,
  history: (orgId: string, subject: PaymentSubject) =>
    ['payments', orgId, 'history', subject.kind, subject.id] as const,
}

export function usePaymentStates(
  orgId: string,
  ids: { bookingIds?: readonly string[]; membershipIds?: readonly string[] },
) {
  const bookingIds = ids.bookingIds ?? []
  const membershipIds = ids.membershipIds ?? []
  return useQuery({
    queryKey: paymentKeys.states(orgId, bookingIds, membershipIds),
    queryFn: () => getPaymentStates(orgId, { bookingIds, membershipIds }),
    enabled: bookingIds.length + membershipIds.length > 0,
  })
}

export function usePaymentHistory(orgId: string, subject: PaymentSubject) {
  return useQuery({
    queryKey: paymentKeys.history(orgId, subject),
    queryFn: () => getPaymentHistory(subject),
  })
}

export type PaymentRequest =
  | {
      kind: 'payment'
      subject: PaymentSubject
      amount: number
      currency: string
      method: PaymentMethod
      reference: string
      /** What it pays for, e.g. "Court 1, Fri, Dec 11" or "Annual plan". */
      what: string
    }
  | {
      kind: 'refund'
      paymentId: string
      amount: number
      currency: string
      reason: string
      what: string
    }

export function useRecordMoney(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (r: PaymentRequest) =>
      r.kind === 'payment'
        ? recordPayment(r.subject, r.amount, r.method, r.reference)
        : recordRefund(r.paymentId, r.amount, r.reason),
    onSettled: () => queryClient.invalidateQueries({ queryKey: paymentKeys.all(orgId) }),
  })
}
