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

export type BookingItem = Pick<DaySlot, 'resourceId' | 'start' | 'end'>

/**
 * Books every item in one go (all or nothing). The database checks the rules and sets the
 * price; the client sends only courts and times (CLAUDE.md §5.2). Returns the booking group id.
 */
export async function createBooking(orgId: string, items: readonly BookingItem[]): Promise<string> {
  const { data, error } = await getSupabase().rpc('create_booking_group', {
    p_org_id: orgId,
    p_items: items.map((i) => ({
      resource_id: i.resourceId,
      start: i.start.toISOString(),
      end: i.end.toISOString(),
    })),
  })
  if (error) throw error
  return data
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'expired'

export type MyBooking = {
  id: string
  groupId: string
  courtName: string
  facilityName: string
  facilityType: string
  start: Date
  end: Date
  status: BookingStatus
  price: number
  currency: string
  /** Before the club's cut-off and still active: the member may cancel online. */
  canCancel: boolean
}

/** The signed-in person's own bookings at one club, oldest first. */
export async function getMyBookings(orgId: string): Promise<MyBooking[]> {
  const { data, error } = await getSupabase().rpc('get_my_bookings', { p_org_id: orgId })
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    groupId: row.booking_group_id,
    courtName: row.resource_name,
    facilityName: row.facility_name,
    facilityType: row.facility_type,
    start: new Date(row.starts_at),
    end: new Date(row.ends_at),
    status: row.status,
    price: row.price,
    currency: row.currency,
    canCancel: row.can_cancel,
  }))
}

export async function cancelBooking(bookingId: string): Promise<void> {
  const { error } = await getSupabase().rpc('cancel_booking', { p_booking_id: bookingId })
  if (error) throw error
}

/**
 * Live availability: calls `onChange` whenever a booking or block at the club changes. The
 * private topic is open to the club's members only, and its messages never say who booked.
 * Returns an unsubscribe function.
 */
export function subscribeAvailability(orgId: string, onChange: () => void): () => void {
  const supabase = getSupabase()
  let channel: ReturnType<typeof supabase.channel> | null = null
  let closed = false
  supabase.realtime
    .setAuth()
    .then(() => {
      if (closed) return
      channel = supabase
        .channel(`availability:${orgId}`, { config: { private: true } })
        .on('broadcast', { event: 'changed' }, onChange)
        .subscribe()
    })
    // Without live updates the grid still refreshes every minute and on focus.
    .catch(() => undefined)
  return () => {
    closed = true
    if (channel) void supabase.removeChannel(channel)
  }
}
