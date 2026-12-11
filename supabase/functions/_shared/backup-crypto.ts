/**
 * Backup file format (ADR-029), runtime-agnostic (Deno Edge Functions, Node restore script,
 * Vitest). The JSON document is gzip-compressed, then encrypted with AES-256-GCM using a key
 * derived from the passphrase with PBKDF2-SHA-256 (600,000 iterations, random 16-byte salt).
 *
 *   bytes 0–4   "LCBK1" (magic + version)
 *   bytes 5–20  salt
 *   bytes 21–32 IV (12 bytes)
 *   rest        ciphertext + 16-byte GCM tag
 *
 * A wrong passphrase or any changed byte fails decryption (GCM authentication).
 */
const MAGIC = new TextEncoder().encode('LCBK1')
const ITERATIONS = 600_000

async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
) {
  const body = new Response(bytes).body
  if (!body) throw new Error('stream')
  const out = body.pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function encryptBackup(
  text: string,
  passphrase: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const zipped = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt)
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, zipped))
  const out = new Uint8Array(MAGIC.length + salt.length + iv.length + cipher.length)
  out.set(MAGIC, 0)
  out.set(salt, MAGIC.length)
  out.set(iv, MAGIC.length + salt.length)
  out.set(cipher, MAGIC.length + salt.length + iv.length)
  return out
}

export class BackupFileError extends Error {
  constructor(readonly problem: 'not_a_backup' | 'wrong_passphrase') {
    super(problem)
  }
}

export async function decryptBackup(file: Uint8Array, passphrase: string): Promise<string> {
  const head = new TextDecoder().decode(file.subarray(0, MAGIC.length))
  if (head !== 'LCBK1' || file.length < 5 + 16 + 12 + 16) throw new BackupFileError('not_a_backup')
  const salt = file.slice(5, 21)
  const iv = file.slice(21, 33)
  const key = await deriveKey(passphrase, salt)
  let zipped: Uint8Array<ArrayBuffer>
  try {
    zipped = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, file.slice(33)),
    )
  } catch {
    throw new BackupFileError('wrong_passphrase')
  }
  return new TextDecoder().decode(await pipe(zipped, new DecompressionStream('gzip')))
}
