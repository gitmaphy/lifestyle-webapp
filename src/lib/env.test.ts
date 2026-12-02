import { describe, expect, it } from 'vitest'
import { EnvError, parseClientEnv } from './env'

const valid = {
  VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
  VITE_SUPABASE_ANON_KEY: 'public-anon-key-placeholder-value',
}

describe('parseClientEnv', () => {
  it('accepts a valid local config', () => {
    expect(parseClientEnv(valid)).toEqual(valid)
  })

  it('accepts an https project URL', () => {
    const env = parseClientEnv({ ...valid, VITE_SUPABASE_URL: 'https://example.supabase.co' })
    expect(env.VITE_SUPABASE_URL).toBe('https://example.supabase.co')
  })

  it('rejects a missing URL and names the key', () => {
    expect(() => parseClientEnv({ VITE_SUPABASE_ANON_KEY: valid.VITE_SUPABASE_ANON_KEY })).toThrow(
      /VITE_SUPABASE_URL/,
    )
  })

  it('rejects a non-http URL', () => {
    expect(() => parseClientEnv({ ...valid, VITE_SUPABASE_URL: 'javascript:alert(1)' })).toThrow(
      EnvError,
    )
  })

  it('rejects an empty or too-short anon key', () => {
    expect(() => parseClientEnv({ ...valid, VITE_SUPABASE_ANON_KEY: '   ' })).toThrow(
      /VITE_SUPABASE_ANON_KEY/,
    )
  })

  it('never echoes values in the error message', () => {
    const leaked = 'not-a-url-but-should-not-leak'
    expect(() => parseClientEnv({ ...valid, VITE_SUPABASE_URL: leaked })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(leaked) as unknown }),
    )
  })
})
