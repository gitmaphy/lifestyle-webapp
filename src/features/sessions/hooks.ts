import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  cancelSession,
  createSession,
  getAttendees,
  getSessions,
  joinSession,
  leaveSession,
  listVenues,
  type SessionInput,
} from './api'

export const sessionKeys = {
  all: (orgId: string) => ['sessions', orgId] as const,
  list: (orgId: string, from: string) => ['sessions', orgId, 'list', from] as const,
  attendees: (orgId: string, id: string) => ['sessions', orgId, 'attendees', id] as const,
  venues: (orgId: string) => ['sessions', orgId, 'venues'] as const,
}

export function useSessions(orgId: string, from: string) {
  return useQuery({
    queryKey: sessionKeys.list(orgId, from),
    queryFn: () => getSessions(orgId, from),
  })
}

export function useAttendees(orgId: string, id: string | null) {
  return useQuery({
    queryKey: sessionKeys.attendees(orgId, id ?? ''),
    queryFn: () => getAttendees(id ?? ''),
    enabled: id !== null,
  })
}

export function useVenues(orgId: string) {
  return useQuery({ queryKey: sessionKeys.venues(orgId), queryFn: () => listVenues(orgId) })
}

function useInvalidate(orgId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: sessionKeys.all(orgId) }),
      queryClient.invalidateQueries({ queryKey: ['booking'] }),
      queryClient.invalidateQueries({ queryKey: ['notifications'] }),
    ])
}

export function useJoinSession(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({ mutationFn: joinSession, onSettled: invalidate })
}

export function useLeaveSession(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({ mutationFn: leaveSession, onSettled: invalidate })
}

export function useCreateSession(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (input: SessionInput) => createSession(orgId, input),
    onSettled: invalidate,
  })
}

export function useCancelSession(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({ mutationFn: cancelSession, onSettled: invalidate })
}
