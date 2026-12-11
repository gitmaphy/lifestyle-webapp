import { getSupabase } from '@/lib/supabase'

export type SessionKind = 'class' | 'clinic' | 'open_play'
export type AttendeeStatus = 'joined' | 'waitlisted' | 'cancelled'

export type ClubSession = {
  id: string
  kind: SessionKind
  title: string
  description: string | null
  facilityType: string
  facilityName: string
  courtName: string | null
  start: Date
  end: Date
  capacity: number
  price: number
  currency: string
  joined: number
  waitlisted: number
  cancelled: boolean
  myStatus: AttendeeStatus | null
  /** Place in the waitlist (1 = next), when waitlisted. */
  myPlace: number | null
}

export type Attendee = { userId: string; name: string; status: AttendeeStatus; place: number }

export type Venue = {
  id: string
  name: string
  facilityType: string
  courts: { id: string; name: string }[]
}

function str(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}
function num(v: unknown): number | null {
  return typeof v === 'number' ? v : null
}
function isStatus(v: unknown): v is AttendeeStatus {
  return v === 'joined' || v === 'waitlisted' || v === 'cancelled'
}

export async function getSessions(orgId: string, from: string): Promise<ClubSession[]> {
  const { data, error } = await getSupabase().rpc('get_sessions', { p_org_id: orgId, p_from: from })
  if (error) throw error
  return data.map((row) => {
    const mine: unknown = row.my_status
    return {
      id: row.id,
      kind: row.kind,
      title: row.title,
      description: str(row.description),
      facilityType: row.facility_type,
      facilityName: row.facility_name,
      courtName: str(row.resource_name),
      start: new Date(row.starts_at),
      end: new Date(row.ends_at),
      capacity: row.capacity,
      price: row.price,
      currency: row.currency,
      joined: row.joined,
      waitlisted: row.waitlisted,
      cancelled: row.cancelled,
      myStatus: isStatus(mine) ? mine : null,
      myPlace: num(row.my_place),
    }
  })
}

export async function joinSession(id: string): Promise<AttendeeStatus> {
  const { data, error } = await getSupabase().rpc('join_session', { p_session_id: id })
  if (error) throw error
  return data
}

export async function leaveSession(id: string): Promise<void> {
  const { error } = await getSupabase().rpc('leave_session', { p_session_id: id })
  if (error) throw error
}

export async function getAttendees(id: string): Promise<Attendee[]> {
  const { data, error } = await getSupabase().rpc('staff_session_attendees', { p_session_id: id })
  if (error) throw error
  return data.map((row) => ({
    userId: row.user_id,
    name: row.full_name,
    status: row.status,
    place: row.place,
  }))
}

/** Active facilities with their active courts (owner/admin scheduling). */
export async function listVenues(orgId: string): Promise<Venue[]> {
  const { data, error } = await getSupabase()
    .from('facilities')
    .select('id, name, facility_type, active, resources(id, name, active)')
    .eq('org_id', orgId)
    .eq('active', true)
    .order('name')
  if (error) throw error
  return data.map((f) => ({
    id: f.id,
    name: f.name,
    facilityType: f.facility_type,
    courts: f.resources
      .filter((r) => r.active)
      .map((r) => ({ id: r.id, name: r.name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
  }))
}

export type SessionInput = {
  facilityId: string
  courtId: string
  kind: SessionKind
  title: string
  description: string
  start: Date
  end: Date
  capacity: number
  price: number
  weeks: number
}

export async function createSession(orgId: string, input: SessionInput): Promise<string> {
  const { data, error } = await getSupabase().rpc('staff_create_session', {
    p_org_id: orgId,
    p_facility_id: input.facilityId,
    p_kind: input.kind,
    p_title: input.title.trim(),
    p_start: input.start.toISOString(),
    p_end: input.end.toISOString(),
    p_capacity: input.capacity,
    p_price: input.price,
    p_description: input.description.trim(),
    p_weeks: input.weeks,
    ...(input.courtId ? { p_resource_id: input.courtId } : {}),
  })
  if (error) throw error
  return data
}

export async function cancelSession(id: string): Promise<void> {
  const { error } = await getSupabase().rpc('staff_cancel_session', { p_session_id: id })
  if (error) throw error
}

export function describeSessionError(error: unknown): string {
  const read = (key: string): string => {
    const v: unknown =
      typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined
    return typeof v === 'string' ? v : ''
  }
  const code = read('code')
  const message = read('message')
  if (code === '42501' && read('hint') === '') return 'Only the club’s owner or admins can do this.'
  if (message && (code === '22023' || code === '23P01' || code === 'P0002' || code === '42501'))
    return message
  return 'Something went wrong. Check your connection and try again.'
}
