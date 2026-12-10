import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  bookLesson,
  getLessonTimes,
  getMyLessons,
  listCoaches,
  listLessonTypes,
  saveCoach,
  saveLessonType,
  type CoachInput,
  type LessonTime,
  type LessonTypeInput,
} from './api'

export const coachKeys = {
  all: (orgId: string) => ['coaches', orgId] as const,
  list: (orgId: string) => ['coaches', orgId, 'list'] as const,
  lessonTypes: (orgId: string) => ['coaches', orgId, 'lesson-types'] as const,
  times: (orgId: string, coachId: string, typeId: string, date: string) =>
    ['coaches', orgId, 'times', coachId, typeId, date] as const,
  mine: (orgId: string, from: string) => ['coaches', orgId, 'mine', from] as const,
}

export function useCoaches(orgId: string) {
  return useQuery({ queryKey: coachKeys.list(orgId), queryFn: () => listCoaches(orgId) })
}

export function useLessonTypes(orgId: string) {
  return useQuery({ queryKey: coachKeys.lessonTypes(orgId), queryFn: () => listLessonTypes(orgId) })
}

export function useLessonTimes(orgId: string, coachId: string, typeId: string, date: string) {
  return useQuery({
    queryKey: coachKeys.times(orgId, coachId, typeId, date),
    queryFn: () => getLessonTimes(orgId, coachId, typeId, date),
    enabled: coachId !== '' && typeId !== '',
  })
}

export function useMyLessons(orgId: string, from: string, enabled: boolean) {
  return useQuery({
    queryKey: coachKeys.mine(orgId, from),
    queryFn: () => getMyLessons(orgId, from),
    enabled,
  })
}

function useInvalidate(orgId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: coachKeys.all(orgId) }),
      queryClient.invalidateQueries({ queryKey: ['booking'] }),
    ])
}

export function useSaveCoach(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (input: CoachInput) => saveCoach(orgId, input),
    onSettled: invalidate,
  })
}

export function useSaveLessonType(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (v: { input: LessonTypeInput; id?: string }) =>
      saveLessonType(orgId, v.input, v.id),
    onSettled: invalidate,
  })
}

export function useBookLesson(orgId: string) {
  const invalidate = useInvalidate(orgId)
  return useMutation({
    mutationFn: (v: { coachId: string; lessonTypeId: string; time: LessonTime }) =>
      bookLesson(orgId, v.coachId, v.lessonTypeId, v.time),
    onSettled: invalidate,
  })
}
