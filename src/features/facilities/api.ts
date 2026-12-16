import type { ResourceAttributes } from '@/features/facility-types/config'
import { limitReachedMessage } from '@/lib/limit-errors'
import { getSupabase } from '@/lib/supabase'

/**
 * Facilities, courts and maintenance blocks (session 009). Row-level security decides who can
 * read and write, including the per-feature gate (ADR-005); these calls never send prices,
 * users or statuses the database computes.
 */
export type Facility = {
  id: string
  orgId: string
  facilityType: string
  name: string
  location: string | null
  active: boolean
  slotMinutes: number
}

export type Resource = {
  id: string
  facilityId: string
  name: string
  attributes: Readonly<Record<string, unknown>>
  sortOrder: number
  active: boolean
}

export type ResourceBlock = {
  id: string
  resourceId: string
  start: Date
  end: Date
  reason: string
}

type FacilityRow = {
  id: string
  org_id: string
  facility_type: string
  name: string
  location: string | null
  active: boolean
  slot_minutes: number
}

const FACILITY_COLUMNS = 'id, org_id, facility_type, name, location, active, slot_minutes'

function toFacility(row: FacilityRow): Facility {
  return {
    id: row.id,
    orgId: row.org_id,
    facilityType: row.facility_type,
    name: row.name,
    location: row.location,
    active: row.active,
    slotMinutes: row.slot_minutes,
  }
}

export async function listFacilities(orgId: string, facilityType: string): Promise<Facility[]> {
  const { data, error } = await getSupabase()
    .from('facilities')
    .select(FACILITY_COLUMNS)
    .eq('org_id', orgId)
    .eq('facility_type', facilityType)
    .order('name')
  if (error) throw error
  return data.map(toFacility)
}

/** Null when the facility doesn't exist or isn't visible (other club, feature turned off). */
export async function getFacility(orgId: string, facilityId: string): Promise<Facility | null> {
  const { data, error } = await getSupabase()
    .from('facilities')
    .select(FACILITY_COLUMNS)
    .eq('org_id', orgId)
    .eq('id', facilityId)
    .maybeSingle()
  if (error) throw error
  return data ? toFacility(data) : null
}

export type FacilityInput = { name: string; location: string }

export async function createFacility(
  orgId: string,
  facilityType: string,
  input: FacilityInput,
): Promise<string> {
  const id = crypto.randomUUID()
  const { error } = await getSupabase()
    .from('facilities')
    .insert({
      id,
      org_id: orgId,
      facility_type: facilityType,
      name: input.name.trim(),
      location: input.location.trim() || null,
    })
  if (error) throw error
  return id
}

export async function updateFacility(
  facilityId: string,
  changes: Partial<FacilityInput> & { active?: boolean },
): Promise<void> {
  const patch: { name?: string; location?: string | null; active?: boolean } = {}
  if (changes.name !== undefined) patch.name = changes.name.trim()
  if (changes.location !== undefined) patch.location = changes.location.trim() || null
  if (changes.active !== undefined) patch.active = changes.active
  const { data, error } = await getSupabase()
    .from('facilities')
    .update(patch)
    .eq('id', facilityId)
    .select('id')
  if (error) throw error
  // RLS hides rows the caller can't change; an empty result means nothing was saved.
  if (data.length === 0) throw new FacilityAccessError()
}

export async function listResources(facilityId: string): Promise<Resource[]> {
  const { data, error } = await getSupabase()
    .from('resources')
    .select('id, facility_id, name, attributes, sort_order, active')
    .eq('facility_id', facilityId)
    .order('sort_order')
    .order('name')
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    facilityId: row.facility_id,
    name: row.name,
    attributes:
      typeof row.attributes === 'object' &&
      row.attributes !== null &&
      !Array.isArray(row.attributes)
        ? row.attributes
        : {},
    sortOrder: row.sort_order,
    active: row.active,
  }))
}

export type ResourceInput = { name: string; attributes: ResourceAttributes }

export async function createResource(
  facility: Pick<Facility, 'id' | 'orgId'>,
  input: ResourceInput,
  sortOrder: number,
): Promise<void> {
  const { error } = await getSupabase().from('resources').insert({
    org_id: facility.orgId,
    facility_id: facility.id,
    name: input.name.trim(),
    attributes: input.attributes,
    sort_order: sortOrder,
  })
  if (error) throw error
}

export async function updateResource(
  resourceId: string,
  changes: Partial<ResourceInput> & { active?: boolean },
): Promise<void> {
  const patch: { name?: string; attributes?: ResourceAttributes; active?: boolean } = {}
  if (changes.name !== undefined) patch.name = changes.name.trim()
  if (changes.attributes !== undefined) patch.attributes = changes.attributes
  if (changes.active !== undefined) patch.active = changes.active
  const { data, error } = await getSupabase()
    .from('resources')
    .update(patch)
    .eq('id', resourceId)
    .select('id')
  if (error) throw error
  if (data.length === 0) throw new FacilityAccessError()
}

/** Blocks that haven't ended yet, for the given courts, soonest first. */
export async function listUpcomingBlocks(
  resourceIds: readonly string[],
  now: Date,
): Promise<ResourceBlock[]> {
  if (resourceIds.length === 0) return []
  const { data, error } = await getSupabase()
    .from('resource_blocks')
    .select('id, resource_id, during, reason')
    .in('resource_id', [...resourceIds])
    .overlaps('during', `[${now.toISOString()},infinity)`)
    .order('during')
  if (error) throw error
  return data.flatMap((row) => {
    const range = parseRange(String(row.during))
    return range ? [{ id: row.id, resourceId: row.resource_id, reason: row.reason, ...range }] : []
  })
}

export async function addBlock(
  resource: { id: string; orgId: string },
  start: Date,
  end: Date,
  reason: string,
): Promise<void> {
  const { error } = await getSupabase()
    .from('resource_blocks')
    .insert({
      org_id: resource.orgId,
      resource_id: resource.id,
      during: `[${start.toISOString()},${end.toISOString()})`,
      reason: reason.trim(),
    })
  if (error) throw error
}

export async function removeBlock(blockId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from('resource_blocks')
    .delete()
    .eq('id', blockId)
    .select('id')
  if (error) throw error
  if (data.length === 0) throw new FacilityAccessError()
}

/** Parses a Postgres tstzrange like ["2027-01-10 00:00:00+00","2027-01-10 04:00:00+00"). */
export function parseRange(text: string): { start: Date; end: Date } | null {
  const match = /^[[(]"?([^",]+)"?,"?([^",]+)"?[\])]$/.exec(text.trim())
  if (!match?.[1] || !match[2]) return null
  // Postgres writes "2027-01-10 00:00:00+00"; JavaScript needs "2027-01-10T00:00:00+00:00".
  const toDate = (value: string) =>
    new Date(value.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'))
  const start = toDate(match[1])
  const end = toDate(match[2])
  return Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ? null : { start, end }
}

export class FacilityAccessError extends Error {
  constructor() {
    super('not_allowed')
  }
}

export function describeFacilityError(error: unknown): string {
  const limit = limitReachedMessage(error)
  if (limit) return limit
  if (error instanceof FacilityAccessError)
    return 'You can’t change this. Only the club’s owner or admins can, while the feature is turned on.'
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
  switch (code) {
    case '23505':
      return 'That name is already used here. Choose another name.'
    case '23P01':
      return 'This overlaps another block on the same court. Change the times or remove the other block first.'
    case '42501':
      return 'You can’t change this. Only the club’s owner or admins can, while the feature is turned on.'
    case '23514':
    case '22023':
      return 'Some values weren’t accepted. Check them and try again.'
    default:
      return 'Couldn’t save your changes. Check your connection and try again.'
  }
}
