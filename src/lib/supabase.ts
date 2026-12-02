import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { parseClientEnv } from './env'

let client: SupabaseClient | undefined

/**
 * Lazily creates the single browser Supabase client (anon key only).
 * Session 002 swaps the generic type for the generated `Database` types.
 */
export function getSupabase(): SupabaseClient {
  if (!client) {
    const env = parseClientEnv(import.meta.env)
    client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  }
  return client
}
