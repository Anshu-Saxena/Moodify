import { NextResponse } from 'next/server'
import { getSupabaseConfigStatus } from '@/lib/supabase/env'

/**
 * Safe configuration check returning boolean presence only.
 * Never exposes URLs, keys, or secrets.
 */
export async function GET() {
  const status = getSupabaseConfigStatus()
  return NextResponse.json(status)
}
