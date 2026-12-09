import { getSupabase } from '@/lib/supabase'
import { parseFacilityTypeConfig, type FacilityTypeConfig } from './config'

export type FacilityType = { key: string; name: string; config: FacilityTypeConfig }

/** Active facility types (the platform feature catalogue), in display order. */
export async function listFacilityTypes(): Promise<FacilityType[]> {
  const { data, error } = await getSupabase()
    .from('facility_types')
    .select('key, name, config')
    .eq('active', true)
    .order('sort_order')
  if (error) throw error
  return data.map((row) => ({
    key: row.key,
    name: row.name,
    config: parseFacilityTypeConfig(row.config),
  }))
}
