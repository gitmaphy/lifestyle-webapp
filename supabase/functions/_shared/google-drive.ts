/**
 * Google Drive for backups (ADR-029): OAuth code flow with PKCE, `drive.file` scope (the app
 * sees only files and folders it created), upload, list and trash. `fetch` is injected so
 * Vitest can test without the network. No tokens or file contents are logged.
 */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FOLDER_MIME = 'application/vnd.google-apps.folder'

type Fetch = (input: string, init?: RequestInit) => Promise<Response>

function base64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function randomToken(bytes = 32): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)))
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64Url(new Uint8Array(digest))
}

export function authUrl(p: {
  clientId: string
  redirectUri: string
  state: string
  challenge: string
}): string {
  const q = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    response_type: 'code',
    scope: DRIVE_SCOPE,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state: p.state,
    code_challenge: p.challenge,
    code_challenge_method: 'S256',
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}`
}

async function tokenRequest(
  fetcher: Fetch,
  body: Record<string, string>,
): Promise<Record<string, unknown>> {
  const res = await fetcher('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body).toString(),
  })
  if (!res.ok) throw new Error(`token_${String(res.status)}`)
  const data: unknown = await res.json()
  return typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {}
}

export async function exchangeCode(
  fetcher: Fetch,
  p: {
    clientId: string
    clientSecret: string
    code: string
    verifier: string
    redirectUri: string
  },
): Promise<{ refreshToken: string; accessToken: string | null }> {
  const data = await tokenRequest(fetcher, {
    client_id: p.clientId,
    client_secret: p.clientSecret,
    code: p.code,
    code_verifier: p.verifier,
    grant_type: 'authorization_code',
    redirect_uri: p.redirectUri,
  })
  if (typeof data.refresh_token !== 'string') throw new Error('no_refresh_token')
  return {
    refreshToken: data.refresh_token,
    accessToken: typeof data.access_token === 'string' ? data.access_token : null,
  }
}

export async function accessToken(
  fetcher: Fetch,
  p: { clientId: string; clientSecret: string; refreshToken: string },
): Promise<string> {
  const data = await tokenRequest(fetcher, {
    client_id: p.clientId,
    client_secret: p.clientSecret,
    refresh_token: p.refreshToken,
    grant_type: 'refresh_token',
  })
  if (typeof data.access_token !== 'string') throw new Error('no_access_token')
  return data.access_token
}

export type DriveFile = { id: string; name: string; createdTime: string }

/** A property of a JSON object, or undefined. */
function field(data: unknown, key: string): unknown {
  return typeof data === 'object' && data !== null ? (Reflect.get(data, key) as unknown) : undefined
}

/** Drive query strings quote values with single quotes; escape them. */
function q(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

export class Drive {
  constructor(
    private readonly fetcher: Fetch,
    private readonly token: string,
  ) {}

  private async call(url: string, init: RequestInit = {}): Promise<unknown> {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${this.token}`)
    const res = await this.fetcher(url, { ...init, headers })
    if (!res.ok) throw new Error(`drive_${String(res.status)}`)
    return res.status === 204 ? null : ((await res.json()) as unknown)
  }

  async list(query: string): Promise<DriveFile[]> {
    const params = new URLSearchParams({
      q: query,
      fields: 'files(id,name,createdTime)',
      orderBy: 'createdTime desc',
      pageSize: '1000',
      spaces: 'drive',
    })
    const data = await this.call(`https://www.googleapis.com/drive/v3/files?${params.toString()}`)
    const files = field(data, 'files')
    return Array.isArray(files) ? (files as DriveFile[]) : []
  }

  /** The connected account's address, shown to the super admin. `drive.file` is enough for this. */
  async accountEmail(): Promise<string | null> {
    const data = await this.call(
      'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',
    )
    const email = field(field(data, 'user'), 'emailAddress')
    return typeof email === 'string' ? email : null
  }

  /** False when the folder was deleted or moved to the trash in Drive. */
  async folderExists(id: string): Promise<boolean> {
    try {
      const data = await this.call(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=trashed`,
      )
      return field(data, 'trashed') !== true
    } catch (e) {
      if (e instanceof Error && e.message === 'drive_404') return false
      throw e
    }
  }

  /** Finds a folder the app created (by name, inside `parent` if given) or creates it. */
  async folder(name: string, parent?: string): Promise<string> {
    const found = await this.list(
      `mimeType = '${FOLDER_MIME}' and name = '${q(name)}' and trashed = false` +
        (parent ? ` and '${q(parent)}' in parents` : ''),
    )
    const first = found.at(0)
    if (first) return first.id
    const created = await this.call('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        mimeType: FOLDER_MIME,
        ...(parent ? { parents: [parent] } : {}),
      }),
    })
    const id = field(created, 'id')
    if (typeof id !== 'string') throw new Error('drive_folder')
    return id
  }

  async upload(folderId: string, name: string, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
    const boundary = `lcbk${randomToken(12)}`
    const meta = JSON.stringify({ name, parents: [folderId], mimeType: 'application/octet-stream' })
    const body = new Blob([
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n`,
      `--${boundary}\r\nContent-Type: application/octet-stream\r\n\r\n`,
      bytes,
      `\r\n--${boundary}--`,
    ])
    const data = await this.call(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        body,
      },
    )
    const id = field(data, 'id')
    if (typeof id !== 'string') throw new Error('drive_upload')
    return id
  }

  backups(folderId: string): Promise<DriveFile[]> {
    return this.list(
      `'${q(folderId)}' in parents and name contains 'lifestyle-backup_' and trashed = false`,
    )
  }

  async trash(id: string): Promise<void> {
    await this.call(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    })
  }
}
