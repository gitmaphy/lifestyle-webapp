import { z } from 'zod'

/**
 * Public client configuration. Only values that are safe to ship to the browser belong here.
 * The Supabase service_role key must never be read by frontend code.
 */
const envSchema = z.object({
  VITE_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  VITE_SUPABASE_ANON_KEY: z.string().trim().min(20),
})

export type ClientEnv = z.infer<typeof envSchema>

export class EnvError extends Error {
  override name = 'EnvError'
}

/** Validates the raw env and returns typed values. Error messages name keys, never values. */
export function parseClientEnv(raw: Record<string, unknown>): ClientEnv {
  const result = envSchema.safeParse(raw)
  if (!result.success) {
    const keys = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))]
    throw new EnvError(`Missing or invalid environment variables: ${keys.join(', ')}`)
  }
  return result.data
}
