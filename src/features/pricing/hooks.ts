import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { facilityKeys } from '@/features/facilities/hooks'
import {
  createPriceRule,
  deletePriceRule,
  getFromPrice,
  listHours,
  listPriceRules,
  saveHours,
  updatePriceRule,
  type DayHours,
  type PriceRuleInput,
} from './api'

export const pricingKeys = {
  all: ['pricing'] as const,
  hours: (facilityId: string) => ['pricing', 'hours', facilityId] as const,
  rules: (facilityId: string) => ['pricing', 'rules', facilityId] as const,
  from: (orgId: string, type: string) => ['pricing', 'from', orgId, type] as const,
}

export function useHours(facilityId: string) {
  return useQuery({ queryKey: pricingKeys.hours(facilityId), queryFn: () => listHours(facilityId) })
}

export function usePriceRules(facilityId: string) {
  return useQuery({
    queryKey: pricingKeys.rules(facilityId),
    queryFn: () => listPriceRules(facilityId),
  })
}

export function useFromPrice(orgId: string, facilityType: string) {
  return useQuery({
    queryKey: pricingKeys.from(orgId, facilityType),
    queryFn: () => getFromPrice(orgId, facilityType),
  })
}

/** Not optimistic: prices and hours reload from the database after each change. */
function useInvalidate() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: pricingKeys.all }),
      queryClient.invalidateQueries({ queryKey: facilityKeys.all }),
    ])
}

export function useSaveHours(facilityId: string) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ slotMinutes, hours }: { slotMinutes: number; hours: DayHours[] }) =>
      saveHours(facilityId, slotMinutes, hours),
    onSuccess: invalidate,
  })
}

export function useSavePriceRule(facility: { id: string; orgId: string }) {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: PriceRuleInput }) =>
      id ? updatePriceRule(id, input) : createPriceRule(facility, input),
    onSuccess: invalidate,
  })
}

export function useDeletePriceRule() {
  const invalidate = useInvalidate()
  return useMutation({ mutationFn: deletePriceRule, onSuccess: invalidate })
}
