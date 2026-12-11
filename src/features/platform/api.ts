import type { Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

export type PlatformCompany = {
  orgId: string
  slug: string
  name: string
  status: Database['public']['Enums']['org_status']
  paidUntil: string | null
  pastDue: boolean
  usersActive: number
  maxUsers: number | null
  enabledFeatures: string[]
  bookingsToday: number
}

export async function getPlatformOverview(): Promise<PlatformCompany[]> {
  const { data, error } = await getSupabase().rpc('platform_overview')
  if (error) throw error
  return data.map((r) => ({
    orgId: r.org_id,
    slug: r.slug,
    name: r.name,
    status: r.status,
    paidUntil: r.paid_until,
    pastDue: r.past_due,
    usersActive: r.users_active,
    maxUsers: r.max_users,
    enabledFeatures: r.enabled_features,
    bookingsToday: r.bookings_today,
  }))
}
