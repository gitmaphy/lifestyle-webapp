import type { Json } from '@/lib/database.types'
import { getSupabase } from '@/lib/supabase'

export type AuditAction = 'insert' | 'update' | 'delete' | 'support_view'

export type AuditEntry = {
  id: number
  orgId: string | null
  orgName: string | null
  actorId: string | null
  actorName: string | null
  action: AuditAction
  entity: string
  entityId: string | null
  changedFields: string[]
  before: Record<string, Json | undefined> | null
  after: Record<string, Json | undefined> | null
  createdAt: Date
}

export type AuditFilters = {
  orgId?: string | undefined
  entity?: string | undefined
  action?: AuditAction | undefined
  since?: Date | undefined
  until?: Date | undefined
}

export const AUDIT_PAGE = 50

function asAction(v: string): AuditAction {
  return v === 'insert' || v === 'update' || v === 'delete' ? v : 'support_view'
}

function asObject(v: Json | null): Record<string, Json | undefined> | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : null
}

export async function getAuditLog(filters: AuditFilters, beforeId?: number): Promise<AuditEntry[]> {
  const { data, error } = await getSupabase().rpc('get_audit_log', {
    p_limit: AUDIT_PAGE,
    ...(filters.orgId ? { p_org_id: filters.orgId } : {}),
    ...(filters.entity ? { p_entity: filters.entity } : {}),
    ...(filters.action ? { p_action: filters.action } : {}),
    ...(filters.since ? { p_since: filters.since.toISOString() } : {}),
    ...(filters.until ? { p_until: filters.until.toISOString() } : {}),
    ...(beforeId !== undefined ? { p_before_id: beforeId } : {}),
  })
  if (error) throw error
  return data.map((r) => ({
    id: r.id,
    orgId: r.org_id,
    orgName: r.org_name,
    actorId: r.actor_id,
    actorName: r.actor_name,
    action: asAction(r.action),
    entity: r.entity,
    entityId: r.entity_id,
    changedFields: r.changed_fields,
    before: asObject(r.before),
    after: asObject(r.after),
    createdAt: new Date(r.created_at),
  }))
}
