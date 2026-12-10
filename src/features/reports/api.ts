import { getSupabase } from '@/lib/supabase'

function num(v: unknown): number {
  return typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : 0
}
function maybe(v: unknown): number | null {
  return v === null || v === undefined ? null : num(v)
}

export type TodayReport = {
  bookingsToday: number
  openHours: number
  usedHours: number
  checkInsToday: number
  activeMemberships: number
  expiringSoon: number
  unpaidReservations: number
  /** Money is null for roles that may not see it (front desk). */
  owed: number | null
  revenueToday: number | null
  revenue30d: number | null
  revenuePrev30d: number | null
  currency: string
}

export async function getToday(orgId: string): Promise<TodayReport> {
  const { data, error } = await getSupabase().rpc('report_today', { p_org_id: orgId })
  if (error) throw error
  const row = data.at(0)
  if (!row) throw new Error('No report')
  return {
    bookingsToday: row.bookings_today,
    openHours: num(row.open_hours),
    usedHours: num(row.used_hours),
    checkInsToday: row.check_ins_today,
    activeMemberships: row.active_memberships,
    expiringSoon: row.expiring_soon,
    unpaidReservations: row.unpaid_reservations,
    owed: maybe(row.owed),
    revenueToday: maybe(row.revenue_today),
    revenue30d: maybe(row.revenue_30d),
    revenuePrev30d: maybe(row.revenue_prev_30d),
    currency: row.currency,
  }
}

export type CourtRow = {
  resourceId: string
  facilityType: string
  facilityName: string
  resourceName: string
  openHours: number
  usedHours: number
  bookings: number
  bookedValue: number | null
}

export async function getCourts(orgId: string, from: string, to: string): Promise<CourtRow[]> {
  const { data, error } = await getSupabase().rpc('report_courts', {
    p_org_id: orgId,
    p_from: from,
    p_to: to,
  })
  if (error) throw error
  return data.map((r) => ({
    resourceId: r.resource_id,
    facilityType: r.facility_type,
    facilityName: r.facility_name,
    resourceName: r.resource_name,
    openHours: num(r.open_hours),
    usedHours: num(r.used_hours),
    bookings: r.bookings,
    bookedValue: maybe(r.booked_value),
  }))
}

export type RevenueRow = {
  day: string
  category: string
  paid: number
  refunded: number
  net: number
  payments: number
}

export async function getRevenue(orgId: string, from: string, to: string): Promise<RevenueRow[]> {
  const { data, error } = await getSupabase().rpc('report_revenue', {
    p_org_id: orgId,
    p_from: from,
    p_to: to,
  })
  if (error) throw error
  return data.map((r) => ({
    day: r.day,
    category: r.category,
    paid: num(r.paid),
    refunded: num(r.refunded),
    net: num(r.net),
    payments: r.payments,
  }))
}

export type MembershipRow = {
  planId: string
  planName: string
  active: number
  ending30d: number
  sold: number
}

export async function getMembershipReport(
  orgId: string,
  from: string,
  to: string,
): Promise<MembershipRow[]> {
  const { data, error } = await getSupabase().rpc('report_memberships', {
    p_org_id: orgId,
    p_from: from,
    p_to: to,
  })
  if (error) throw error
  return data.map((r) => ({
    planId: r.plan_id,
    planName: r.plan_name,
    active: r.active,
    ending30d: r.ending_30d,
    sold: r.sold,
  }))
}
