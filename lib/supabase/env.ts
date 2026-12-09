export interface SupabaseEnv {
  url: string
  anonKey: string
}

export interface SupabaseConfigStatus {
  configured: boolean
  hasUrl: boolean
  hasAnonKey: boolean
}

function readCleanEnv(value: string | undefined, placeholderFragment: string): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (trimmed.includes(placeholderFragment)) return null
  return trimmed
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const url = readCleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL, 'your-project-ref')
  const anonKey = readCleanEnv(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    'your-supabase',
  )

  const hasUrl = Boolean(url)
  const hasAnonKey = Boolean(anonKey)

  return {
    configured: hasUrl && hasAnonKey,
    hasUrl,
    hasAnonKey,
  }
}

export function getSupabaseEnv(): SupabaseEnv | null {
  const url = readCleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL, 'your-project-ref')
  const anonKey = readCleanEnv(
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    'your-supabase',
  )

  if (!url || !anonKey) return null
  return { url, anonKey }
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseEnv() !== null
}
