import { limitReachedMessage } from '@/lib/limit-errors'
import { getSupabase } from '@/lib/supabase'

export type AvailabilityWindow = { weekday: number; start: string; end: string }

export type Coach = {
  id: string
  userId: string
  name: string
  bio: string | null
  facilityTypes: string[]
  active: boolean
  availability: AvailabilityWindow[]
}

export type LessonType = {
  id: string
  facilityType: string
  name: string
  minutes: number
  price: number
  currency: string
  active: boolean
}

export type LessonTime = { start: Date; end: Date; resourceId: string; resourceName: string }

export type CoachLesson = {
  bookingId: string
  start: Date
  end: Date
  courtName: string
  lessonName: string
  studentName: string
  status: string
}

/** Coaches the caller may see (members: active ones), with their weekly windows. */
export async function listCoaches(orgId: string): Promise<Coach[]> {
  const { data, error } = await getSupabase()
    .from('coaches')
    .select(
      'id, user_id, display_name, bio, facility_types, active, coach_availability(weekday, start_time, end_time)',
    )
    .eq('org_id', orgId)
    .order('display_name')
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    userId: row.user_id,
    name: row.display_name,
    bio: row.bio,
    facilityTypes: row.facility_types,
    active: row.active,
    availability: row.coach_availability
      .map((w) => ({
        weekday: w.weekday,
        start: w.start_time.slice(0, 5),
        end: w.end_time.slice(0, 5),
      }))
      .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)),
  }))
}

export async function listLessonTypes(orgId: string): Promise<LessonType[]> {
  const { data, error } = await getSupabase()
    .from('lesson_types')
    .select('id, facility_type, name, minutes, price, currency, active')
    .eq('org_id', orgId)
    .order('name')
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    facilityType: row.facility_type,
    name: row.name,
    minutes: row.minutes,
    price: row.price,
    currency: row.currency,
    active: row.active,
  }))
}

export type CoachInput = {
  userId: string
  name: string
  bio: string
  facilityTypes: string[]
  active: boolean
  availability: AvailabilityWindow[]
}

/** Owner/admin: saves a coach's profile, then their weekly windows. */
export async function saveCoach(orgId: string, input: CoachInput): Promise<string> {
  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('save_coach', {
    p_org_id: orgId,
    p_user_id: input.userId,
    p_display_name: input.name.trim(),
    p_facility_types: input.facilityTypes,
    p_bio: input.bio.trim(),
    p_active: input.active,
  })
  if (error) throw error
  const { error: windowsError } = await supabase.rpc('set_coach_availability', {
    p_coach_id: data,
    p_windows: input.availability,
  })
  if (windowsError) throw windowsError
  return data
}

export type LessonTypeInput = {
  facilityType: string
  name: string
  minutes: number
  price: number
  active: boolean
}

export async function saveLessonType(
  orgId: string,
  input: LessonTypeInput,
  id?: string,
): Promise<string> {
  const { data, error } = await getSupabase().rpc('save_lesson_type', {
    p_org_id: orgId,
    p_facility_type: input.facilityType,
    p_name: input.name.trim(),
    p_minutes: input.minutes,
    p_price: input.price,
    p_active: input.active,
    ...(id ? { p_lesson_type_id: id } : {}),
  })
  if (error) throw error
  return data
}

export async function getLessonTimes(
  orgId: string,
  coachId: string,
  lessonTypeId: string,
  date: string,
): Promise<LessonTime[]> {
  const { data, error } = await getSupabase().rpc('get_lesson_times', {
    p_org_id: orgId,
    p_coach_id: coachId,
    p_lesson_type_id: lessonTypeId,
    p_date: date,
  })
  if (error) throw error
  return data.map((row) => ({
    start: new Date(row.starts_at),
    end: new Date(row.ends_at),
    resourceId: row.resource_id,
    resourceName: row.resource_name,
  }))
}

/** Books the lesson and its court in one step; any failure books nothing. */
export async function bookLesson(
  orgId: string,
  coachId: string,
  lessonTypeId: string,
  time: LessonTime,
): Promise<string> {
  const { data, error } = await getSupabase().rpc('book_lesson', {
    p_org_id: orgId,
    p_coach_id: coachId,
    p_lesson_type_id: lessonTypeId,
    p_resource_id: time.resourceId,
    p_start: time.start.toISOString(),
  })
  if (error) throw error
  return data
}

export async function getMyLessons(orgId: string, from: string): Promise<CoachLesson[]> {
  const { data, error } = await getSupabase().rpc('coach_my_lessons', {
    p_org_id: orgId,
    p_from: from,
  })
  if (error) throw error
  return data.map((row) => ({
    bookingId: row.booking_id,
    start: new Date(row.starts_at),
    end: new Date(row.ends_at),
    courtName: row.resource_name,
    lessonName: row.lesson_name,
    studentName: row.student_name,
    status: row.status,
  }))
}

/** Set-up errors (owner/admin panels). */
export function describeCoachError(error: unknown): string {
  const limit = limitReachedMessage(error)
  if (limit) return limit
  const code = read(error, 'code')
  const message = read(error, 'message')
  if (code === '42501') return 'Only the club’s owner or admins can change coaches and lessons.'
  if ((code === '22023' || code === 'P0002') && message) return message
  return 'Couldn’t save this. Check your connection and try again.'
}

/** Booking a lesson: the coach and the court are booked together or not at all. */
export function describeLessonError(error: unknown): string {
  const hint = read(error, 'hint')
  const message = read(error, 'message')
  if (hint === 'coach_taken')
    return 'The coach was just booked by someone else. Nothing was booked. Pick another time.'
  if (hint === 'slot_taken')
    return 'The court was just booked by someone else. Nothing was booked. Pick another time.'
  if (message && hint)
    return `${message.replace('Slot 1: ', '').replace('Slot 1 ', 'The time ')} Nothing was booked.`
  return 'We couldn’t book the lesson. Nothing was booked. Please try again.'
}

function read(error: unknown, key: string): string {
  const value: unknown =
    typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined
  return typeof value === 'string' ? value : ''
}
