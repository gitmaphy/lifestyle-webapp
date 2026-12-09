import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addBlock,
  createFacility,
  createResource,
  getFacility,
  listFacilities,
  listResources,
  listUpcomingBlocks,
  removeBlock,
  updateFacility,
  updateResource,
  type Facility,
  type FacilityInput,
  type ResourceInput,
} from './api'

export const facilityKeys = {
  all: ['facilities'] as const,
  list: (orgId: string, type: string) => ['facilities', orgId, 'list', type] as const,
  detail: (orgId: string, id: string) => ['facilities', orgId, 'detail', id] as const,
  resources: (facilityId: string) => ['facilities', 'resources', facilityId] as const,
  blocks: (facilityId: string) => ['facilities', 'blocks', facilityId] as const,
}

export function useFacilities(orgId: string, facilityType: string, enabled = true) {
  return useQuery({
    queryKey: facilityKeys.list(orgId, facilityType),
    queryFn: () => listFacilities(orgId, facilityType),
    enabled,
  })
}

export function useFacility(orgId: string, facilityId: string) {
  return useQuery({
    queryKey: facilityKeys.detail(orgId, facilityId),
    queryFn: () => getFacility(orgId, facilityId),
  })
}

export function useResources(facilityId: string, enabled = true) {
  return useQuery({
    queryKey: facilityKeys.resources(facilityId),
    queryFn: () => listResources(facilityId),
    enabled,
  })
}

export function useUpcomingBlocks(facilityId: string, resourceIds: readonly string[] | undefined) {
  return useQuery({
    queryKey: [...facilityKeys.blocks(facilityId), resourceIds] as const,
    queryFn: () => listUpcomingBlocks(resourceIds ?? [], new Date()),
    enabled: resourceIds !== undefined,
  })
}

/** Not optimistic: lists reload from the database after each change. */
function useInvalidateFacilities() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: facilityKeys.all })
}

export function useCreateFacility(orgId: string, facilityType: string) {
  const invalidate = useInvalidateFacilities()
  return useMutation({
    mutationFn: (input: FacilityInput) => createFacility(orgId, facilityType, input),
    onSuccess: invalidate,
  })
}

export function useUpdateFacility() {
  const invalidate = useInvalidateFacilities()
  return useMutation({
    mutationFn: ({
      id,
      ...changes
    }: { id: string } & Partial<FacilityInput> & { active?: boolean }) =>
      updateFacility(id, changes),
    onSuccess: invalidate,
  })
}

export function useCreateResource(facility: Pick<Facility, 'id' | 'orgId'>) {
  const invalidate = useInvalidateFacilities()
  return useMutation({
    mutationFn: ({ input, sortOrder }: { input: ResourceInput; sortOrder: number }) =>
      createResource(facility, input, sortOrder),
    onSuccess: invalidate,
  })
}

export function useUpdateResource() {
  const invalidate = useInvalidateFacilities()
  return useMutation({
    mutationFn: ({
      id,
      ...changes
    }: { id: string } & Partial<ResourceInput> & { active?: boolean }) =>
      updateResource(id, changes),
    onSuccess: invalidate,
  })
}

export function useAddBlock(orgId: string) {
  const invalidate = useInvalidateFacilities()
  return useMutation({
    mutationFn: (input: { resourceId: string; start: Date; end: Date; reason: string }) =>
      addBlock({ id: input.resourceId, orgId }, input.start, input.end, input.reason),
    onSuccess: invalidate,
  })
}

export function useRemoveBlock() {
  const invalidate = useInvalidateFacilities()
  return useMutation({ mutationFn: removeBlock, onSuccess: invalidate })
}
