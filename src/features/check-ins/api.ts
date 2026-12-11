import { getSupabase } from '@/lib/supabase'

export type CheckInReason =
  | 'not_member'
  | 'no_membership'
  | 'not_started'
  | 'expired'
  | 'frozen'
  | 'no_gym'
  | 'no_visits'
  | 'already_today'

export type CheckInStatus = {
  /** null when the member can check in now. */
  reason: CheckInReason | null
  planName: string | null
  endsOn: string | null
  visitsLeft: number | null
  checkedInAt: Date | null
}

export type TodayCheckIn = { id: string; userId: string; name: string; at: Date }

const REASONS: readonly CheckInReason[] = [
  'not_member',
  'no_membership',
  'not_started',
  'expired',
  'frozen',
  'no_gym',
  'no_visits',
  'already_today',
]

function toReason(value: unknown): CheckInReason | null {
  if (typeof value !== 'string') return null
  return REASONS.find((r) => r === value) ?? 'not_member'
}

/** Whether this member can check in to the gym today, with their plan. Staff only. */
export async function getCheckInStatus(orgId: string, userId: string): Promise<CheckInStatus> {
  const { data, error } = await getSupabase().rpc('staff_check_in_status', {
    p_org_id: orgId,
    p_user_id: userId,
  })
  if (error) throw error
  const row = data[0]
  if (!row)
    return {
      reason: 'not_member',
      planName: null,
      endsOn: null,
      visitsLeft: null,
      checkedInAt: null,
    }
  // Generated types mark these non-null; the database returns null where nothing applies.
  const plan: unknown = row.plan_name
  const ends: unknown = row.ends_on
  const visits: unknown = row.visits_left
  const at: unknown = row.checked_in_at
  return {
    reason: toReason(row.reason),
    planName: typeof plan === 'string' ? plan : null,
    endsOn: typeof ends === 'string' ? ends : null,
    visitsLeft: typeof visits === 'number' ? visits : null,
    checkedInAt: typeof at === 'string' ? new Date(at) : null,
  }
}

export async function checkIn(orgId: string, userId: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('check_in', {
    p_org_id: orgId,
    p_user_id: userId,
  })
  if (error) throw error
  return data
}

export async function getTodayCheckIns(orgId: string): Promise<TodayCheckIn[]> {
  const { data, error } = await getSupabase().rpc('staff_check_ins_today', { p_org_id: orgId })
  if (error) throw error
  return data.map((row) => ({
    id: row.check_in_id,
    userId: row.user_id,
    name: row.full_name,
    at: new Date(row.checked_in_at),
  }))
}

/** The refusal reason a failed check-in carries (hint), if any. */
export function checkInErrorReason(error: unknown): CheckInReason | null {
  const hint: unknown =
    typeof error === 'object' && error !== null ? Reflect.get(error, 'hint') : null
  return typeof hint === 'string' ? toReason(hint) : null
}
