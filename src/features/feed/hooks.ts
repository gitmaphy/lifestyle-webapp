import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getFeed, savePost, setPostState, type PostInput } from './api'

export const feedKeys = {
  all: (orgId: string) => ['feed', orgId] as const,
  list: (orgId: string, archived: boolean) => ['feed', orgId, archived] as const,
}

export function useFeed(orgId: string, includeArchived = false) {
  return useQuery({
    queryKey: feedKeys.list(orgId, includeArchived),
    queryFn: () => getFeed(orgId, includeArchived),
  })
}

export function useSavePost(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { input: PostInput; id?: string }) => savePost(orgId, v.input, v.id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: feedKeys.all(orgId) }),
  })
}

export function useSetPostState(orgId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; change: { pinned: boolean } | { archived: boolean } }) =>
      setPostState(v.id, v.change),
    onSettled: () => queryClient.invalidateQueries({ queryKey: feedKeys.all(orgId) }),
  })
}
