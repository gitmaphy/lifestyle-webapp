import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { companyKeys } from '@/features/companies/hooks'
import {
  getBillingOverview,
  getBillingSettings,
  getMySubscription,
  listPayments,
  listPlans,
  recordPayment,
  saveBillingSettings,
  setCompanyPlan,
  upsertPlan,
  type BillingSettings,
  type PaymentInput,
  type PlanInput,
} from './api'

export const billingKeys = {
  all: ['admin', 'billing'] as const,
  plans: ['admin', 'billing', 'plans'] as const,
  overview: ['admin', 'billing', 'overview'] as const,
  settings: ['admin', 'billing', 'settings'] as const,
  payments: (orgId: string) => ['admin', 'billing', 'payments', orgId] as const,
  mine: (orgId: string) => ['org', orgId, 'subscription'] as const,
}

export function usePlans() {
  return useQuery({ queryKey: billingKeys.plans, queryFn: listPlans })
}

export function useBillingOverview() {
  return useQuery({ queryKey: billingKeys.overview, queryFn: getBillingOverview })
}

export function useBillingSettings() {
  return useQuery({ queryKey: billingKeys.settings, queryFn: getBillingSettings })
}

export function usePayments(orgId: string | null) {
  return useQuery({
    queryKey: billingKeys.payments(orgId ?? ''),
    queryFn: () => listPayments(orgId ?? ''),
    enabled: orgId !== null,
  })
}

export function useMySubscription(orgId: string, enabled: boolean) {
  return useQuery({
    queryKey: billingKeys.mine(orgId),
    queryFn: () => getMySubscription(orgId),
    enabled,
    staleTime: 5 * 60_000,
  })
}

function useInvalidateBilling() {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: billingKeys.all })
    await queryClient.invalidateQueries({ queryKey: companyKeys.all })
  }
}

export function useUpsertPlan() {
  const invalidate = useInvalidateBilling()
  return useMutation({ mutationFn: (input: PlanInput) => upsertPlan(input), onSuccess: invalidate })
}

export function useSetCompanyPlan() {
  const invalidate = useInvalidateBilling()
  return useMutation({
    mutationFn: ({ orgId, planId }: { orgId: string; planId: string | null }) =>
      setCompanyPlan(orgId, planId),
    onSuccess: invalidate,
  })
}

export function useRecordPayment() {
  const invalidate = useInvalidateBilling()
  return useMutation({
    mutationFn: (input: PaymentInput) => recordPayment(input),
    onSuccess: invalidate,
  })
}

export function useSaveBillingSettings() {
  const invalidate = useInvalidateBilling()
  return useMutation({
    mutationFn: (input: BillingSettings) => saveBillingSettings(input),
    onSuccess: invalidate,
  })
}
