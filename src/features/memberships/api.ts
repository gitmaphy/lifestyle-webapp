import { getSupabase } from '@/lib/supabase'

export type PlanKind = 'monthly' | 'annual' | 'day_pass' | 'punch_card'
export type PlanFeature = { facilityType: string; freeHours: number }

export type Plan = {
  id: string
  name: string
  kind: PlanKind
  price: number
  currency: string
  visits: number | null
  validDays: number | null
  description: string | null
  active: boolean
  features: PlanFeature[]
}

export async function listPlans(orgId: string): Promise<Plan[]> {
  const { data, error } = await getSupabase()
    .from('membership_plans')
    .select(
      'id, name, kind, price, currency, visits, valid_days, description, active, membership_plan_features(facility_type, free_hours)',
    )
    .eq('org_id', orgId)
    .order('active', { ascending: false })
    .order('name')
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    price: row.price,
    currency: row.currency,
    visits: row.visits,
    validDays: row.valid_days,
    description: row.description,
    active: row.active,
    features: row.membership_plan_features
      .map((f) => ({ facilityType: f.facility_type, freeHours: f.free_hours }))
      .sort((a, b) => a.facilityType.localeCompare(b.facilityType)),
  }))
}

export type PlanInput = {
  name: string
  kind: PlanKind
  price: number
  visits: number | null
  validDays: number | null
  description: string | null
  features: PlanFeature[]
}

/** Creates (no id) or edits a plan; the database checks the sports and fixes the currency. */
export async function savePlan(orgId: string, input: PlanInput, id?: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('save_membership_plan', {
    p_org_id: orgId,
    p_name: input.name,
    p_kind: input.kind,
    p_price: input.price,
    p_features: input.features.map((f) => ({
      facility_type: f.facilityType,
      free_hours: f.freeHours,
    })),
    ...(id ? { p_plan_id: id } : {}),
    ...(input.visits !== null ? { p_visits: input.visits } : {}),
    ...(input.validDays !== null ? { p_valid_days: input.validDays } : {}),
    ...(input.description ? { p_description: input.description } : {}),
  })
  if (error) throw error
  return data
}

export async function setPlanActive(planId: string, active: boolean): Promise<void> {
  const { error } = await getSupabase().rpc('set_membership_plan_active', {
    p_plan_id: planId,
    p_active: active,
  })
  if (error) throw error
}

export type MemberState =
  'active' | 'frozen' | 'upcoming' | 'expired' | 'used_up' | 'cancelled' | 'none'

export type ClubMember = {
  userId: string
  name: string
  email: string
  role: string
  membershipId: string | null
  planName: string | null
  planKind: PlanKind | null
  startsOn: string | null
  endsOn: string | null
  state: MemberState
  visitsLeft: number | null
}

function toState(value: string): MemberState {
  switch (value) {
    case 'active':
    case 'frozen':
    case 'upcoming':
    case 'expired':
    case 'used_up':
    case 'cancelled':
      return value
    default:
      return 'none'
  }
}

/** Nullable columns the generated types mark non-null. */
function opt<T>(value: T): T | null {
  return (value as unknown) === null ? null : value
}

export async function listMembers(orgId: string): Promise<ClubMember[]> {
  const { data, error } = await getSupabase().rpc('staff_list_members', { p_org_id: orgId })
  if (error) throw error
  return data.map((row) => ({
    userId: row.user_id,
    name: row.full_name,
    email: row.email,
    role: row.role,
    membershipId: opt(row.membership_id),
    planName: opt(row.plan_name),
    planKind: opt(row.plan_kind),
    startsOn: opt(row.starts_on),
    endsOn: opt(row.ends_on),
    state: toState(row.state),
    visitsLeft: opt(row.visits_left),
  }))
}

export type Membership = {
  id: string
  planId: string
  planName: string
  planKind: PlanKind
  startsOn: string
  endsOn: string
  status: 'active' | 'frozen' | 'cancelled'
  frozenOn: string | null
  visitsLeft: number | null
  price: number
  currency: string
}

export async function getMemberships(orgId: string, userId: string): Promise<Membership[]> {
  const { data, error } = await getSupabase().rpc('get_member_memberships', {
    p_org_id: orgId,
    p_user_id: userId,
  })
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    planId: row.plan_id,
    planName: row.plan_name,
    planKind: row.plan_kind,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    status: row.status,
    frozenOn: opt(row.frozen_on),
    visitsLeft: opt(row.visits_left),
    price: row.price,
    currency: row.currency,
  }))
}

export async function assignMembership(
  orgId: string,
  userId: string,
  planId: string,
  startsOn: string,
): Promise<string> {
  const { data, error } = await getSupabase().rpc('assign_membership', {
    p_org_id: orgId,
    p_user_id: userId,
    p_plan_id: planId,
    p_starts_on: startsOn,
  })
  if (error) throw error
  return data
}

export type MembershipAction = 'renew' | 'freeze' | 'unfreeze' | 'cancel'

export async function changeMembership(id: string, action: MembershipAction): Promise<void> {
  const supabase = getSupabase()
  const args = { p_membership_id: id }
  const { error } = await (() => {
    switch (action) {
      case 'renew':
        return supabase.rpc('renew_membership', args)
      case 'freeze':
        return supabase.rpc('freeze_membership', args)
      case 'unfreeze':
        return supabase.rpc('unfreeze_membership', args)
      case 'cancel':
        return supabase.rpc('cancel_membership', args)
    }
  })()
  if (error) throw error
}

/** The database's own sentence for rule errors (they're written for people); generic otherwise. */
export function describeMembershipError(error: unknown): string {
  const get = (key: string): unknown =>
    typeof error === 'object' && error !== null ? Reflect.get(error, key) : undefined
  const code = get('code')
  const message = get('message')
  if (code === '42501') return 'Only the club’s owner or admins can change memberships.'
  if ((code === '22023' || code === '23P01' || code === 'P0002') && typeof message === 'string') {
    return message
  }
  return 'Couldn’t save this. Check your connection and try again.'
}

export type MyEntitlements = {
  membershipId: string
  planName: string
  planKind: PlanKind
  startsOn: string
  endsOn: string
  status: 'active' | 'frozen' | 'cancelled'
  visitsLeft: number | null
  visitsTotal: number | null
  sports: { facilityType: string; freeMinutes: number; usedMinutes: number }[]
}

/** The member's current (or next) membership with free minutes per sport this club month. */
export async function getMyEntitlements(orgId: string): Promise<MyEntitlements | null> {
  const { data, error } = await getSupabase().rpc('get_my_entitlements', { p_org_id: orgId })
  if (error) throw error
  const first = data.at(0)
  if (!first) return null
  return {
    membershipId: first.membership_id,
    planName: first.plan_name,
    planKind: first.plan_kind,
    startsOn: first.starts_on,
    endsOn: first.ends_on,
    status: first.status,
    visitsLeft: opt(first.visits_left),
    visitsTotal: opt(first.visits_total),
    sports: data.map((row) => ({
      facilityType: row.facility_type,
      freeMinutes: row.free_minutes,
      usedMinutes: row.used_minutes,
    })),
  }
}
