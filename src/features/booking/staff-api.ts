import { getSupabase } from '@/lib/supabase'
import type { BookingItem, DaySlot, SlotState } from './api'

/** A staff grid cell: the member grid plus who booked (staff only) and why a time is blocked. */
export type StaffSlot = DaySlot & {
  bookingId: string | null
  /** The member's name, or the walk-in's name. Never shown to members. */
  bookedFor: string | null
  walkIn: boolean
  blockReason: string | null
}

function toState(value: string): SlotState {
  switch (value) {
    case 'available':
    case 'booked':
    case 'blocked':
    case 'past':
      return value
    default:
      return 'unavailable'
  }
}

export async function getStaffBookingDay(
  orgId: string,
  facilityType: string,
  date: string,
): Promise<StaffSlot[]> {
  const { data, error } = await getSupabase().rpc('staff_get_booking_day', {
    p_org_id: orgId,
    p_facility_type: facilityType,
    p_date: date,
  })
  if (error) throw error
  return data.map((row) => {
    // Generated types mark these non-null; the database returns null when nothing is there.
    const bookingId: unknown = row.booking_id
    const bookedFor: unknown = row.booked_for
    const blockReason: unknown = row.block_reason
    return {
      resourceId: row.resource_id,
      resourceName: row.resource_name,
      facilityId: row.facility_id,
      facilityName: row.facility_name,
      start: new Date(row.starts_at),
      end: new Date(row.ends_at),
      price: null,
      state: toState(row.state),
      bookingId: typeof bookingId === 'string' ? bookingId : null,
      bookedFor: typeof bookedFor === 'string' ? bookedFor : null,
      walkIn: row.walk_in,
      blockReason: typeof blockReason === 'string' ? blockReason : null,
    }
  })
}

export type MemberMatch = { userId: string; name: string; email: string }

/** Active members of the club matching a name or email (2+ characters). Staff only. */
export async function findMembers(orgId: string, query: string): Promise<MemberMatch[]> {
  const { data, error } = await getSupabase().rpc('staff_find_members', {
    p_org_id: orgId,
    p_query: query,
  })
  if (error) throw error
  return data.map((row) => ({ userId: row.user_id, name: row.full_name, email: row.email }))
}

export type BookFor = { kind: 'member'; userId: string } | { kind: 'walk-in'; name: string }

/** Staff book for a member or a walk-in; the database applies every booking rule and price. */
export async function staffCreateBooking(
  orgId: string,
  items: readonly BookingItem[],
  bookFor: BookFor,
): Promise<string> {
  const who =
    bookFor.kind === 'member'
      ? { p_user_id: bookFor.userId }
      : { p_guest_name: bookFor.name.trim() }
  const { data, error } = await getSupabase().rpc('create_booking_group', {
    p_org_id: orgId,
    p_items: items.map((i) => ({
      resource_id: i.resourceId,
      start: i.start.toISOString(),
      end: i.end.toISOString(),
    })),
    ...who,
  })
  if (error) throw error
  return data
}

/** Moves one booking: cancel and rebook in one transaction, so a failure changes nothing. */
export async function moveBooking(bookingId: string, to: BookingItem): Promise<string> {
  const { data, error } = await getSupabase().rpc('staff_move_booking', {
    p_booking_id: bookingId,
    p_resource_id: to.resourceId,
    p_start: to.start.toISOString(),
    p_end: to.end.toISOString(),
  })
  if (error) throw error
  return data
}
