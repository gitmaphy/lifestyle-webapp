import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  listCompanies,
  listTimezones,
  setCompanyStatus,
  upsertCompany,
  type CompanyInput,
  type CompanyStatus,
} from './api'

export const companyKeys = {
  all: ['admin', 'companies'] as const,
  timezones: ['admin', 'timezones'] as const,
}

export function useCompanies() {
  return useQuery({ queryKey: companyKeys.all, queryFn: listCompanies })
}

export function useTimezones() {
  return useQuery({ queryKey: companyKeys.timezones, queryFn: listTimezones, staleTime: Infinity })
}

/** Not optimistic: the list refreshes from the database after each save (CLAUDE.md §6.4). */
export function useUpsertCompany() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CompanyInput) => upsertCompany(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: companyKeys.all }),
  })
}

export function useSetCompanyStatus() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: CompanyStatus }) =>
      setCompanyStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: companyKeys.all }),
  })
}
