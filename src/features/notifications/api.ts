import { getSupabase } from '@/lib/supabase'

export type NotificationKind =
  | 'booking_confirmed'
  | 'booking_cancelled'
  | 'booking_moved'
  | 'booking_reminder'
  | 'membership_expiring'
  | 'waitlist_promoted'
  | 'session_cancelled'
  | 'subscription_due'

export type AppNotification = {
  id: string
  kind: NotificationKind
  createdAt: Date
  read: boolean
  /** The court, or the session title for session notifications. */
  courtName: string
  start: Date
  end: Date
  /** Slots in the reservation (multi-slot bookings give one notification). */
  slotCount: number
  /** Cancelled by club staff rather than the member. */
  byStaff: boolean
  /** Membership reminders only: the plan and its last day (yyyy-MM-dd). */
  planName: string | null
  endsOn: string | null
  /** Subscription reminders only: the due date (yyyy-MM-dd) and days left when sent. */
  dueOn: string | null
  daysLeft: number | null
}

export async function getMyNotifications(orgId: string): Promise<AppNotification[]> {
  const { data, error } = await getSupabase().rpc('get_my_notifications', { p_org_id: orgId })
  if (error) throw error
  return data.map((row) => {
    // Generated types mark read_at non-null; the database returns null for unread rows.
    const readAt: unknown = row.read_at
    // Booking columns are null for membership reminders (and the other way round).
    const text = (value: unknown): string | null => (typeof value === 'string' ? value : null)
    const startsAt = text(row.starts_at)
    const endsAt = text(row.ends_at)
    return {
      id: row.id,
      kind: row.kind,
      createdAt: new Date(row.created_at),
      read: typeof readAt === 'string',
      courtName: text(row.resource_name) ?? '',
      start: new Date(startsAt ?? row.created_at),
      end: new Date(endsAt ?? row.created_at),
      slotCount: row.slot_count,
      byStaff: row.by_staff,
      planName: text(row.plan_name),
      endsOn: text(row.ends_on),
      dueOn: text(row.due_on),
      daysLeft: typeof row.days_left === 'number' ? row.days_left : null,
    }
  })
}

/** Marks the given notifications read, or all of them at this club when ids is omitted. */
export async function markNotificationsRead(orgId: string, ids?: readonly string[]): Promise<void> {
  const { error } = await getSupabase().rpc(
    'mark_notifications_read',
    ids ? { p_org_id: orgId, p_ids: [...ids] } : { p_org_id: orgId },
  )
  if (error) throw error
}

/** Private per-person channel; the message has no content, the app just refetches. */
export function subscribeNotifications(userId: string, onNew: () => void): () => void {
  const supabase = getSupabase()
  let channel: ReturnType<typeof supabase.channel> | null = null
  let closed = false
  supabase.realtime
    .setAuth()
    .then(() => {
      if (closed) return
      channel = supabase
        .channel(`notifications:${userId}`, { config: { private: true } })
        .on('broadcast', { event: 'new' }, onNew)
        .subscribe()
    })
    // Without live updates the list still refreshes every minute and on focus.
    .catch(() => undefined)
  return () => {
    closed = true
    if (channel) void supabase.removeChannel(channel)
  }
}
