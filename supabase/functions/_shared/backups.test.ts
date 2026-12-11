import { describe, expect, it, vi } from 'vitest'
import { BackupFileError, decryptBackup, encryptBackup } from './backup-crypto.ts'
import { buildBackup, type ExportDeps, type Filter, type Row } from './backup-export.ts'
import {
  backupToDrive,
  handleBackupExport,
  handleScheduledRun,
  reason,
  sameSecret,
  type RunDeps,
} from './backup-handlers.ts'
import { isDue, latestSlot, pickExpired } from './backup-schedule.ts'

const ORG_A = '0a000000-0000-0000-0000-00000000000a'
const ORG_B = '0b000000-0000-0000-0000-00000000000b'

/** A fake database: every table has rows for two companies. */
function fakeDb(): ExportDeps & { calls: { table: string; filter: Filter }[] } {
  const calls: { table: string; filter: Filter }[] = []
  const rowsFor = (table: string): Row[] => {
    if (table === 'organizations')
      return [
        { id: ORG_A, slug: 'club-a' },
        { id: ORG_B, slug: 'club-b' },
      ]
    if (table === 'profiles') return [{ id: 'u1' }, { id: 'u2' }]
    if (table === 'facility_types') return [{ key: 'tennis' }]
    if (table === 'platform_admins') return [{ user_id: 'u9' }]
    return [
      { id: `${table}-1`, org_id: ORG_A },
      { id: `${table}-2`, org_id: ORG_B },
    ]
  }
  return {
    calls,
    now: () => new Date('2026-12-11T00:00:00Z'),
    readUsers: (orgId) =>
      Promise.resolve(
        orgId === ORG_A ? [{ id: 'u1', email: 'a@example.test' }] : [{ id: 'u1' }, { id: 'u2' }],
      ),
    readPage: (table, _order, filter, from) => {
      calls.push({ table, filter })
      if (from > 0) return Promise.resolve([])
      const all = rowsFor(table)
      return Promise.resolve(
        filter ? all.filter((r) => filter.values.includes(String(r[filter.column]))) : all,
      )
    },
  }
}

describe('backup file encryption', () => {
  it('round-trips with the passphrase and refuses a wrong one', async () => {
    const file = await encryptBackup('{"hello":"club"}', 'correct horse battery')
    expect(new TextDecoder().decode(file.subarray(0, 5))).toBe('LCBK1')
    expect(new TextDecoder().decode(file)).not.toContain('hello')
    await expect(decryptBackup(file, 'correct horse battery')).resolves.toBe('{"hello":"club"}')
    await expect(decryptBackup(file, 'wrong passphrase!')).rejects.toBeInstanceOf(BackupFileError)
    await expect(decryptBackup(new Uint8Array(64), 'x')).rejects.toThrow('not_a_backup')
  }, 20_000)
})

describe('backup document', () => {
  it('a company backup holds only that company and no platform tables', async () => {
    const db = fakeDb()
    const { json, manifest } = await buildBackup(db, ORG_A)
    const doc = JSON.parse(json) as { tables: Record<string, Row[]> }
    expect(manifest.scope).toEqual({ orgId: ORG_A, slug: 'club-a' })
    expect(doc.tables.platform_admins).toBeUndefined()
    expect(doc.tables.bookings).toEqual([{ id: 'bookings-1', org_id: ORG_A }])
    expect(doc.tables.organizations).toEqual([{ id: ORG_A, slug: 'club-a' }])
    expect(doc.tables.profiles).toEqual([{ id: 'u1' }])
    expect(manifest.tables.payments).toBe(1)
    expect(manifest.users).toBe(1)
    expect(
      db.calls
        .filter((c) => c.table === 'payments')
        .every((c) => c.filter?.values.join() === ORG_A),
    ).toBe(true)
  })
  it('an all-companies backup has everything, with counts in the manifest', async () => {
    const { manifest, rowCount } = await buildBackup(fakeDb(), null)
    expect(manifest.scope.slug).toBeNull()
    expect(manifest.tables.platform_admins).toBe(1)
    expect(manifest.tables.bookings).toBe(2)
    expect(rowCount).toBe(Object.values(manifest.tables).reduce((n, c) => n + c, 0))
  })
})

function runDeps(over: Partial<RunDeps> = {}): RunDeps & { finished: unknown[] } {
  const finished: unknown[] = []
  return {
    ...fakeDb(),
    passphrase: 'correct horse battery',
    startRun: () => Promise.resolve('run-1'),
    finishRun: (_id, r) => {
      finished.push(r)
      return Promise.resolve()
    },
    openDrive: () => Promise.resolve(null),
    driveSettings: () =>
      Promise.resolve({
        folderName: 'Backups',
        folderId: 'f-main',
        keepCount: 2,
        perCompanyFiles: false,
      }),
    saveFolderId: () => Promise.resolve(),
    listCompanies: () =>
      Promise.resolve([
        { id: ORG_A, slug: 'club-a' },
        { id: ORG_B, slug: 'club-b' },
      ]),
    finished,
    ...over,
  }
}

describe('backup-export handler', () => {
  const caller = { callerId: 'super', checkSuperAdmin: () => Promise.resolve(null) }
  it('refuses anyone who is not the super admin with MFA', async () => {
    const res = await handleBackupExport(
      { orgId: null, target: 'download' },
      {
        ...runDeps(),
        callerId: 'owner',
        checkSuperAdmin: () => Promise.resolve({ code: '42501' }),
      },
    )
    expect(res).toMatchObject({ status: 403, body: { error: 'forbidden' } })
    expect(
      (
        await handleBackupExport(
          {},
          { ...runDeps(), callerId: null, checkSuperAdmin: () => Promise.resolve(null) },
        )
      ).status,
    ).toBe(401)
  })
  it('needs a passphrase and, for Drive, a connection', async () => {
    expect(
      await handleBackupExport(
        { orgId: null, target: 'download' },
        { ...runDeps({ passphrase: null }), ...caller },
      ),
    ).toMatchObject({
      status: 409,
      body: { error: 'no_passphrase' },
    })
    expect(
      await handleBackupExport({ orgId: null, target: 'drive' }, { ...runDeps(), ...caller }),
    ).toMatchObject({
      status: 409,
      body: { error: 'drive_not_connected' },
    })
  })
  it('returns an encrypted file and records the run', async () => {
    const deps = { ...runDeps(), ...caller }
    const res = await handleBackupExport({ orgId: ORG_A, target: 'download' }, deps)
    expect(res.status).toBe(200)
    if (res.kind !== 'file') throw new Error('expected a file')
    expect(res.fileName).toBe('lifestyle-backup_club-a_20261211T000000Z.lcbackup')
    const doc = JSON.parse(await decryptBackup(res.file, 'correct horse battery')) as {
      manifest: { scope: { slug: string } }
    }
    expect(doc.manifest.scope.slug).toBe('club-a')
    expect(deps.finished).toEqual([expect.objectContaining({ ok: true, fileName: res.fileName })])
  }, 20_000)
})

describe('Google Drive backups', () => {
  it('uploads, keeps the newest N and writes one file per company when asked', async () => {
    const uploads: string[] = []
    const trashed: string[] = []
    const drive = {
      folder: vi.fn((name: string) => Promise.resolve(`f-${name}`)),
      upload: (folder: string, name: string) => {
        uploads.push(`${folder}/${name}`)
        return Promise.resolve('new')
      },
      backups: () =>
        Promise.resolve([
          { id: 'old', name: 'a', createdTime: '2026-12-01T00:00:00Z' },
          { id: 'mid', name: 'b', createdTime: '2026-12-05T00:00:00Z' },
          { id: 'new', name: 'c', createdTime: '2026-12-11T00:00:00Z' },
        ]),
      trash: (id: string) => {
        trashed.push(id)
        return Promise.resolve()
      },
    }
    const deps = runDeps({
      driveSettings: () =>
        Promise.resolve({
          folderName: 'Backups',
          folderId: 'f-main',
          keepCount: 2,
          perCompanyFiles: true,
        }),
    })
    const res = await backupToDrive(deps, drive, null)
    expect(res.ok).toBe(true)
    expect(uploads).toEqual([
      'f-main/lifestyle-backup_all-companies_20261211T000000Z.lcbackup',
      'f-club-a/lifestyle-backup_club-a_20261211T000000Z.lcbackup',
      'f-club-b/lifestyle-backup_club-b_20261211T000000Z.lcbackup',
    ])
    expect(trashed).toEqual(['old', 'old', 'old'])
  }, 30_000)
  it('scheduled runs need the cron secret', async () => {
    expect(
      (await handleScheduledRun('nope', { ...runDeps(), cronSecret: 'abc', scopeOrgId: null }))
        .status,
    ).toBe(401)
    expect(sameSecret('abc', 'abc')).toBe(true)
    expect(sameSecret('', '')).toBe(false)
  })
  it('history reasons are short codes, never messages', () => {
    expect(reason(new Error('drive_403'))).toBe('drive_403')
    expect(reason(new Error('token leaked ya29.secret'))).toBe('unexpected')
  })
})

describe('schedule', () => {
  const daily = { frequency: 'daily' as const, weekday: 7, time: '03:00', timeZone: 'Asia/Manila' }
  it('finds the latest slot in the schedule time zone', () => {
    // 02:00 in Manila on Dec 12 → slot was 03:00 Manila on Dec 11 (19:00 UTC Dec 10).
    expect(latestSlot(new Date('2026-12-11T18:00:00Z'), daily).toISOString()).toBe(
      '2026-12-10T19:00:00.000Z',
    )
    expect(latestSlot(new Date('2026-12-11T19:30:00Z'), daily).toISOString()).toBe(
      '2026-12-11T19:00:00.000Z',
    )
    const weekly = {
      frequency: 'weekly' as const,
      weekday: 1,
      time: '03:00',
      timeZone: 'Asia/Manila',
    }
    expect(latestSlot(new Date('2026-12-14T01:00:00Z'), weekly).toISOString()).toBe(
      '2026-12-13T19:00:00.000Z',
    )
    // New York, across the DST change (Nov 1, 2026).
    const ny = {
      frequency: 'daily' as const,
      weekday: 7,
      time: '03:00',
      timeZone: 'America/New_York',
    }
    expect(latestSlot(new Date('2026-11-02T12:00:00Z'), ny).toISOString()).toBe(
      '2026-11-02T08:00:00.000Z',
    )
  })
  it('is due once per slot', () => {
    const now = new Date('2026-12-11T20:00:00Z')
    expect(isDue(now, daily, null)).toBe(true)
    expect(isDue(now, daily, new Date('2026-12-11T19:05:00Z'))).toBe(false)
    expect(isDue(now, daily, new Date('2026-12-10T19:05:00Z'))).toBe(true)
  })
  it('keeps the newest backups', () => {
    const files = ['2026-12-01', '2026-12-03', '2026-12-02'].map((d) => ({
      createdTime: `${d}T00:00:00Z`,
    }))
    expect(pickExpired(files, 2).map((f) => f.createdTime)).toEqual(['2026-12-01T00:00:00Z'])
    expect(pickExpired(files, 0)).toHaveLength(2)
  })
})
