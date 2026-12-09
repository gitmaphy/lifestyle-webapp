import { getSupabase } from '@/lib/supabase'

/** What a member may do with a slot. Never says who booked it (CLAUDE.md §5.5). */
export type SlotState = 'available' | 'booked' | 'blocked' | 'past' | 'unavailable'

export type DaySlot = {
  resourceId: string
  resourceName: string
  facilityId: string
  facilityName: string
  start: Date
  end: Date
  /** Price for the signed-in person, from the database; null = can't be booked. */
  price: number | null
  state: SlotState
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

/** Every slot of every court of one facility type on one club day (yyyy-MM-dd). */
export async function getBookingDay(
  orgId: string,
  facilityType: string,
  date: string,
): Promise<DaySlot[]> {
  const { data, error } = await getSupabase().rpc('get_booking_day', {
    p_org_id: orgId,
    p_facility_type: facilityType,
    p_date: date,
  })
  if (error) throw error
  return data.map((row) => {
    // Generated types mark price non-null; null means the time has no price.
    const price: unknown = row.price
    return {
      resourceId: row.resource_id,
      resourceName: row.resource_name,
      facilityId: row.facility_id,
      facilityName: row.facility_name,
      start: new Date(row.starts_at),
      end: new Date(row.ends_at),
      price: typeof price === 'number' ? price : null,
      state: toState(row.state),
    }
  })
}
