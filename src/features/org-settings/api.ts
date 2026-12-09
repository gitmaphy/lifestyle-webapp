import type { Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

type BrandingRpcArgs = Database['public']['Functions']['update_org_branding']['Args']

export type OrgSettings = {
  orgId: string
  brandColor: string | null
  logoPath: string | null
  logoUrl: string | null
  advanceDays: number
  cancelCutoffHours: number
  maxHoursPerDay: number
  multiDayEnabled: boolean
  pendingHoldMinutes: number
  /** Edit token: a save made from an older version is refused. */
  version: string
}

export type BrandingInput = {
  name: string
  brandColor: string | null
  logoPath: string | null
  expectedVersion: string
}

export type BookingRulesInput = {
  advanceDays: number
  cancelCutoffHours: number
  maxHoursPerDay: number
  multiDayEnabled: boolean
  pendingHoldMinutes: number
  expectedVersion: string
}

const BUCKET = 'branding'

export function logoPublicUrl(path: string | null): string | null {
  if (!path) return null
  return getSupabase().storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

export async function getOrgSettings(orgId: string): Promise<OrgSettings> {
  const { data, error } = await getSupabase()
    .from('org_settings')
    .select(
      'org_id, brand_color, logo_path, advance_days, cancel_cutoff_hours, max_hours_per_day, multi_day_enabled, pending_hold_minutes, updated_at',
    )
    .eq('org_id', orgId)
    .single()
  if (error) throw error
  return {
    orgId: data.org_id,
    brandColor: data.brand_color,
    logoPath: data.logo_path,
    logoUrl: logoPublicUrl(data.logo_path),
    advanceDays: data.advance_days,
    cancelCutoffHours: data.cancel_cutoff_hours,
    maxHoursPerDay: data.max_hours_per_day,
    multiDayEnabled: data.multi_day_enabled,
    pendingHoldMinutes: data.pending_hold_minutes,
    version: data.updated_at,
  }
}

type BrandingArgs = Omit<BrandingRpcArgs, 'p_brand_color' | 'p_logo_path'> & {
  p_brand_color: string | null
  p_logo_path: string | null
}

export async function updateBranding(orgId: string, input: BrandingInput): Promise<string> {
  const args: BrandingArgs = {
    p_org_id: orgId,
    p_name: input.name,
    p_brand_color: input.brandColor,
    p_logo_path: input.logoPath,
    p_expected_version: input.expectedVersion,
  }
  // The generator can't express nullable arguments; null colour or logo means "none".
  const { data, error } = await getSupabase().rpc('update_org_branding', args as BrandingRpcArgs)
  if (error) throw error
  return data
}

export async function updateBookingRules(orgId: string, input: BookingRulesInput): Promise<string> {
  const { data, error } = await getSupabase().rpc('update_org_booking_rules', {
    p_org_id: orgId,
    p_advance_days: input.advanceDays,
    p_cancel_cutoff_hours: input.cancelCutoffHours,
    p_max_hours_per_day: input.maxHoursPerDay,
    p_multi_day_enabled: input.multiDayEnabled,
    p_pending_hold_minutes: input.pendingHoldMinutes,
    p_expected_version: input.expectedVersion,
  })
  if (error) throw error
  return data
}

/** Uploads a prepared logo into the company's own folder. Returns its path. */
export async function uploadLogo(orgId: string, blob: Blob, ext: 'png' | 'webp'): Promise<string> {
  const path = `${orgId}/logo-${String(Date.now())}.${ext}`
  const { error } = await getSupabase()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: ext === 'webp' ? 'image/webp' : 'image/png', upsert: false })
  if (error) throw error
  return path
}

/** Best effort: removes a logo that is no longer used. */
export async function removeLogo(path: string): Promise<void> {
  await getSupabase().storage.from(BUCKET).remove([path])
}

/** Maps database errors from the settings RPCs to a field or a form message. */
export function describeSettingsError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  const hint =
    typeof error === 'object' && error !== null && 'hint' in error ? String(error.hint) : ''
  if (code === '40001') {
    return 'Someone else changed these settings while you were editing. Reload the page to see their changes, then try again.'
  }
  if (hint === 'org_inactive') return 'Your club is suspended, so settings can’t be changed.'
  if (code === '42501') return 'Only the club’s owner or admins can change settings.'
  if (code === '23514' || code === '22023')
    return 'Some values weren’t accepted. Check them and try again.'
  return 'Couldn’t save your changes. Check your connection and try again.'
}
