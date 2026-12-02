import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './database.types'
import { parseClientEnv } from './env'

export type TypedSupabaseClient = SupabaseClient<Database>

let client: TypedSupabaseClient | undefined

/**
 * Lazily creates the single browser Supabase client (anon key only), typed from the generated
 * schema. Regenerate `database.types.ts` after every migration: `npm run db:types`.
 */
export function getSupabase(): TypedSupabaseClient {
  if (!client) {
    const env = parseClientEnv(import.meta.env)
    client = createClient<Database>(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  }
  return client
}
