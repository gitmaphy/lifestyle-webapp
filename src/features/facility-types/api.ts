import { getSupabase } from '@/lib/supabase'

export type FacilityType = { key: string; name: string }

/** Active facility types (the platform feature catalogue), in display order. */
export async function listFacilityTypes(): Promise<FacilityType[]> {
  const { data, error } = await getSupabase()
    .from('facility_types')
    .select('key, name')
    .eq('active', true)
    .order('sort_order')
  if (error) throw error
  return data
}
