import type { AuditAction, AuditEntry } from './api'
import type { Json } from '@/lib/database.types'

/** What changed, in plain words. Unknown tables fall back to their name. */
export const ENTITY_LABELS: Record<string, string> = {
  organizations: 'Company',
  org_members: 'Company user',
  org_features: 'Feature',
  org_settings: 'Club settings',
  platform_admins: 'Platform admin',
  facility_types: 'Facility type',
  facilities: 'Facility',
  resources: 'Court',
  resource_blocks: 'Blocked time',
  operating_hours: 'Opening hours',
  price_rules: 'Price',
  booking_groups: 'Reservation',
  bookings: 'Booking',
  membership_plans: 'Membership plan',
  membership_plan_features: 'Plan sport',
  memberships: 'Membership',
  entitlement_usage: 'Free hours used',
  payments: 'Payment',
  refunds: 'Refund',
  check_ins: 'Check-in',
  coaches: 'Coach',
  lesson_types: 'Lesson type',
  club_sessions: 'Class or open play',
  session_attendees: 'Session place',
  feed_posts: 'Feed post',
}

const LABELS = new Map(Object.entries(ENTITY_LABELS))

export function isKnownEntity(entity: string): boolean {
  return LABELS.has(entity)
}

export function entityLabel(entity: string): string {
  return LABELS.get(entity) ?? entity.replace(/_/g, ' ')
}

export function actionLabel(action: AuditAction): string {
  switch (action) {
    case 'insert':
      return 'Added'
    case 'update':
      return 'Changed'
    case 'delete':
      return 'Removed'
    case 'support_view':
      return 'Support visit'
  }
}

function show(v: Json | undefined): string {
  if (v === undefined || v === null) return '—'
  if (typeof v === 'string') return v
  return JSON.stringify(v)
}

/** Field-by-field changes for the details view (only fields the database returned). */
export function changeRows(entry: AuditEntry): { field: string; before: string; after: string }[] {
  const fields =
    entry.changedFields.length > 0
      ? entry.changedFields
      : Object.keys(entry.after ?? entry.before ?? {}).filter((f) => f !== 'id' && f !== 'org_id')
  const before = new Map(Object.entries(entry.before ?? {}))
  const after = new Map(Object.entries(entry.after ?? {}))
  return fields
    .filter((f) => before.has(f) || after.has(f))
    .map((f) => ({
      field: f.replace(/_/g, ' '),
      before: show(before.get(f)),
      after: show(after.get(f)),
    }))
}
