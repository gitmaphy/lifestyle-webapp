import { useQuery } from '@tanstack/react-query'
import { listFacilityTypes, type FacilityType } from './api'
import { GENERIC_CONFIG, type FacilityTypeConfig } from './config'

export const facilityTypeKeys = { all: ['facility-types'] as const }

export function useFacilityTypes() {
  return useQuery({
    queryKey: facilityTypeKeys.all,
    queryFn: listFacilityTypes,
    // The catalogue changes rarely; one fetch per session is enough.
    staleTime: 10 * 60 * 1000,
  })
}

/** Display name for a facility type key, falling back to the key itself while loading. */
export function facilityTypeName(types: readonly FacilityType[] | undefined, key: string): string {
  return types?.find((t) => t.key === key)?.name ?? key.charAt(0).toUpperCase() + key.slice(1)
}

/** Resource noun and attribute definitions for a facility type (generic while loading). */
export function facilityTypeConfig(
  types: readonly FacilityType[] | undefined,
  key: string,
): FacilityTypeConfig {
  return types?.find((t) => t.key === key)?.config ?? GENERIC_CONFIG
}
