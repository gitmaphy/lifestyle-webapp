import type { Database } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

/**
 * Opening hours and price rules (session 010). Prices are only ever computed by the database
 * (quote_price); the app reads rules to show them and sends rule edits.
 */
export type Audience = Database['public']['Enums']['price_audience']

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7
export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7]

export type DayHours = { weekday: Weekday; openTime: string; closeTime: string }

export type PriceRule = {
  id: string
  facilityId: string
  resourceId: string | null
  weekdays: Weekday[]
  startTime: string
  endTime: string
  audience: Audience
  pricePerHour: number
  label: string | null
}

export type PriceRuleInput = Omit<PriceRule, 'id' | 'facilityId'>

function isWeekday(value: number): value is Weekday {
  return Number.isInteger(value) && value >= 1 && value <= 7
}

/** "06:00:00" → "06:00". */
const hhmm = (time: string) => time.slice(0, 5)

export async function listHours(facilityId: string): Promise<DayHours[]> {
  const { data, error } = await getSupabase()
    .from('operating_hours')
    .select('weekday, open_time, close_time')
    .eq('facility_id', facilityId)
    .order('weekday')
  if (error) throw error
  return data.flatMap((row) =>
    isWeekday(row.weekday)
      ? [{ weekday: row.weekday, openTime: hhmm(row.open_time), closeTime: hhmm(row.close_time) }]
      : [],
  )
}

/** Saves slot length and the whole week at once; days left out are closed. */
export async function saveHours(
  facilityId: string,
  slotMinutes: number,
  hours: readonly DayHours[],
): Promise<void> {
  const { error } = await getSupabase().rpc('set_facility_hours', {
    p_facility_id: facilityId,
    p_slot_minutes: slotMinutes,
    p_hours: hours.map((h) => ({
      weekday: h.weekday,
      open_time: h.openTime,
      close_time: h.closeTime,
    })),
  })
  if (error) throw error
}

export async function listPriceRules(facilityId: string): Promise<PriceRule[]> {
  const { data, error } = await getSupabase()
    .from('price_rules')
    .select(
      'id, facility_id, resource_id, weekdays, start_time, end_time, audience, price_per_hour, label',
    )
    .eq('facility_id', facilityId)
    .order('start_time')
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    facilityId: row.facility_id,
    resourceId: row.resource_id,
    weekdays: row.weekdays.filter(isWeekday),
    startTime: hhmm(row.start_time),
    endTime: hhmm(row.end_time),
    audience: row.audience,
    pricePerHour: row.price_per_hour,
    label: row.label,
  }))
}

function emptyToNull(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value
}

function toRow(input: PriceRuleInput) {
  return {
    resource_id: input.resourceId,
    weekdays: [...input.weekdays].sort(),
    start_time: input.startTime,
    end_time: input.endTime,
    audience: input.audience,
    // Sent as entered (two decimals); the database stores numeric(12,2).
    price_per_hour: input.pricePerHour,
    label: emptyToNull(input.label?.trim()),
  }
}

export async function createPriceRule(
  facility: { id: string; orgId: string },
  input: PriceRuleInput,
): Promise<void> {
  const { error } = await getSupabase()
    .from('price_rules')
    .insert({ org_id: facility.orgId, facility_id: facility.id, ...toRow(input) })
  if (error) throw error
}

export async function updatePriceRule(id: string, input: PriceRuleInput): Promise<void> {
  const { data, error } = await getSupabase()
    .from('price_rules')
    .update(toRow(input))
    .eq('id', id)
    .select('id')
  if (error) throw error
  if (data.length === 0) throw Object.assign(new Error('not_allowed'), { code: '42501' })
}

export async function deletePriceRule(id: string): Promise<void> {
  const { data, error } = await getSupabase().from('price_rules').delete().eq('id', id).select('id')
  if (error) throw error
  if (data.length === 0) throw Object.assign(new Error('not_allowed'), { code: '42501' })
}

/** Lowest hourly price the signed-in user pays for this feature, or null. */
export async function getFromPrice(orgId: string, facilityType: string): Promise<number | null> {
  const { data, error } = await getSupabase().rpc('get_facility_from_price', {
    p_org_id: orgId,
    p_facility_type: facilityType,
  })
  if (error) throw error
  // Generated types mark the result non-null; null means nothing is priced yet.
  const value: unknown = data
  return typeof value === 'number' ? value : null
}

export function describePricingError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  switch (code) {
    case '23P01':
      return 'This price overlaps another price for the same people, days and times. Change the days or times, or edit the other price.'
    case '42501':
      return 'You can’t change this. Only the club’s owner or admins can, while the feature is turned on.'
    case '23514':
    case '22023':
    case '22007':
      return 'Some values weren’t accepted. Check them and try again.'
    default:
      return 'Couldn’t save your changes. Check your connection and try again.'
  }
}
