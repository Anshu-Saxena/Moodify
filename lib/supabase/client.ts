import { createBrowserClient } from '@supabase/ssr'
import { getSupabaseEnv } from './env'

let browserClient: ReturnType<typeof createBrowserClient> | null = null

export function createClient() {
  const env = getSupabaseEnv()
  if (!env) return null

  if (!browserClient) {
    browserClient = createBrowserClient(env.url, env.anonKey)
  }
  return browserClient
}
