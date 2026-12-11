import { describe, expect, it } from 'vitest'
import type { AuditEntry } from './api'
import { changeRows, entityLabel } from './labels'

const base: AuditEntry = {
  id: 1,
  orgId: 'o',
  orgName: 'Club A',
  actorId: null,
  actorName: null,
  action: 'update',
  entity: 'organizations',
  entityId: 'o',
  changedFields: ['max_users', 'guest_name'],
  before: { max_users: 5, status: 'active' },
  after: { max_users: 8, status: 'active' },
  createdAt: new Date(0),
}

describe('audit labels', () => {
  it('names tables in plain words', () => {
    expect(entityLabel('resources')).toBe('Court')
    expect(entityLabel('some_new_table')).toBe('some new table')
  })
  it('lists only changed fields the database returned (hidden ones are skipped)', () => {
    expect(changeRows(base)).toEqual([{ field: 'max users', before: '5', after: '8' }])
  })
  it('shows all fields of an added row', () => {
    expect(
      changeRows({
        ...base,
        action: 'insert',
        changedFields: [],
        before: null,
        after: { id: 'x', status: 'active' },
      }),
    ).toEqual([{ field: 'status', before: '—', after: 'active' }])
  })
})
