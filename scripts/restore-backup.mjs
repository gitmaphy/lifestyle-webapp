#!/usr/bin/env node
/**
 * Turns an encrypted backup file into restore.sql (session 026, ADR-029).
 *
 *   node scripts/restore-backup.mjs <file.lcbackup> [--org <slug>] [--out restore.sql]
 *
 * Asks for the passphrase (or reads BACKUP_PASSPHRASE). Run restore.sql on a FRESH staging
 * project with the migrations applied, check it, and only then on production. Sign-ins are
 * recreated without passwords: people reset their password to sign in again.
 * --org keeps one company's data from an all-companies backup.
 *
 * File format (same as supabase/functions/_shared/backup-crypto.ts): "LCBK1" | salt 16 | IV 12 |
 * AES-256-GCM(gzip(JSON)), key = PBKDF2-SHA-256(passphrase, salt, 600,000).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { webcrypto } from 'node:crypto'
import { gunzipSync } from 'node:zlib'

const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const file = args.find((a, i) => !a.startsWith('--') && !['--org', '--out'].includes(args[i - 1]))
const orgSlug = flag('--org')
const out = flag('--out') ?? 'restore.sql'

if (!file) {
  console.error(
    'Usage: node scripts/restore-backup.mjs <file.lcbackup> [--org <slug>] [--out restore.sql]',
  )
  process.exit(2)
}

async function askPassphrase() {
  if (process.env.BACKUP_PASSPHRASE) return process.env.BACKUP_PASSPHRASE
  const rl = createInterface({ input: process.stdin, output: process.stderr, terminal: true })
  const value = await rl.question('Backup passphrase: ')
  rl.close()
  return value
}

async function decrypt(bytes, passphrase) {
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== 'LCBK1') {
    throw new Error('This is not a backup file.')
  }
  const subtle = webcrypto.subtle
  const base = await subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  const key = await subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes.slice(5, 21), iterations: 600_000 },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  )
  let zipped
  try {
    zipped = await subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(21, 33) },
      key,
      bytes.slice(33),
    )
  } catch {
    throw new Error('Wrong passphrase, or the file was changed.')
  }
  return JSON.parse(gunzipSync(Buffer.from(zipped)).toString('utf8'))
}

const ident = (name) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Unexpected table name: ${name}`)
  return name
}

function literal(json) {
  const text = JSON.stringify(json)
  if (text.includes('$lcbk$')) throw new Error('Unexpected text in the backup.')
  return `$lcbk$${text}$lcbk$::jsonb`
}

function keepOrg(doc, slug) {
  const org = (doc.tables.organizations ?? []).find((o) => o.slug === slug)
  if (!org) throw new Error(`No company with the slug "${slug}" in this backup.`)
  const members = new Set(
    (doc.tables.org_members ?? []).filter((m) => m.org_id === org.id).map((m) => m.user_id),
  )
  const plans = new Set([
    org.platform_plan_id,
    ...(doc.tables.platform_payments ?? [])
      .filter((p) => p.org_id === org.id)
      .map((p) => p.plan_id),
  ])
  const tables = {}
  for (const [name, rows] of Object.entries(doc.tables)) {
    if (name === 'platform_admins' || name === 'platform_billing_settings') continue
    if (name === 'facility_types') tables[name] = rows
    else if (name === 'organizations') tables[name] = [org]
    else if (name === 'platform_plans') tables[name] = rows.filter((r) => plans.has(r.id))
    else if (name === 'profiles') tables[name] = rows.filter((r) => members.has(r.id))
    else tables[name] = rows.filter((r) => r.org_id === org.id)
  }
  return { ...doc, users: doc.users.filter((u) => members.has(u.id)), tables }
}

const passphrase = await askPassphrase()
let doc = await decrypt(new Uint8Array(readFileSync(file)), passphrase)
if (doc.manifest?.format !== 1) {
  throw new Error('This backup was made by a newer version. Update the script.')
}
if (orgSlug) doc = keepOrg(doc, orgSlug)

const users = literal(doc.users)
const lines = [
  `-- Restore of ${doc.manifest.scope.slug ?? 'all companies'}, backup made ${doc.manifest.createdAt}.`,
  '-- Run on a fresh project with the migrations applied. Any error rolls everything back.',
  'begin;',
  // Rows go back exactly as they were: skip triggers (audit, user limits, immutability) while loading.
  'set local session_replication_role = replica;',
  'insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)',
  "  select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, now(), u.created_at, now()",
  `  from jsonb_to_recordset(${users}) as u(id uuid, email text, created_at timestamptz)`,
  '  on conflict (id) do nothing;',
  'insert into auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at)',
  "  select gen_random_uuid(), u.id, 'email', u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email), now(), now()",
  `  from jsonb_to_recordset(${users}) as u(id uuid, email text)`,
  '  on conflict do nothing;',
]
for (const [name, rows] of Object.entries(doc.tables)) {
  if (rows.length === 0) continue
  const table = `public.${ident(name)}`
  // One row that the migrations already created: replace it, or "do nothing" would keep defaults.
  if (name === 'platform_billing_settings') lines.push(`delete from ${table};`)
  const override = name === 'audit_log' ? ' overriding system value' : ''
  lines.push(
    `insert into ${table}${override} select * from jsonb_populate_recordset(null::${table}, ${literal(rows)}) on conflict do nothing;`,
  )
}
lines.push(
  "select setval(pg_get_serial_sequence('public.audit_log', 'id'), coalesce((select max(id) from public.audit_log), 1));",
  'commit;',
  '',
)
writeFileSync(out, lines.join('\n'))
const total = Object.values(doc.tables).reduce((n, rows) => n + rows.length, 0)
console.log(
  `Wrote ${out}: ${String(total)} rows in ${String(Object.keys(doc.tables).length)} tables, ${String(doc.users.length)} sign-ins.`,
)
