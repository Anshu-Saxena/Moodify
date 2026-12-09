import { NextResponse } from 'next/server'
import { z } from 'zod'
import {
  analyzeJournalEntry,
  JournalAnalysisServiceError,
} from '@/lib/ai/gemini-service'
import { NOTE_MAX_LENGTH } from '@/lib/moods'
import {
  fetchImportedHealthRecords,
  summarizeHealthRecords,
  type ImportedHealthRow,
} from '@/lib/supabase/health-service'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export const runtime = 'nodejs'

const MAX_BODY_BYTES = 8 * 1024
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX_REQUESTS = 5
const requestSchema = z
  .object({
    transcript: z.string().trim().min(1).max(NOTE_MAX_LENGTH),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .strict()

const requestsByUser = new Map<string, { count: number; resetAt: number }>()

function isValidDateKey(value: string): boolean {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function consumeRateLimit(userId: string): number {
  const now = Date.now()
  for (const [id, entry] of requestsByUser) {
    if (entry.resetAt <= now) requestsByUser.delete(id)
  }

  const existing = requestsByUser.get(userId)
  if (existing && existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return Math.max(1, Math.ceil((existing.resetAt - now) / 1000))
  }

  if (requestsByUser.size >= 10_000 && !existing) {
    const oldestUserId = requestsByUser.keys().next().value
    if (oldestUserId) requestsByUser.delete(oldestUserId)
  }

  requestsByUser.set(userId, {
    count: (existing?.count ?? 0) + 1,
    resetAt: existing?.resetAt ?? now + RATE_LIMIT_WINDOW_MS,
  })
  return 0
}

function jsonError(error: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error }, { status, headers })
}

export async function GET() {
  try {
    const supabase = await createServerSupabaseClient()
    if (!supabase) {
      return jsonError('Journal analysis requires a configured Supabase session.', 503)
    }

    const { data: auth, error } = await supabase.auth.getUser()
    if (error || !auth.user) {
      return jsonError('Sign in to check journal analysis configuration.', 401)
    }

    return NextResponse.json(
      { configured: Boolean(process.env.GEMINI_API_KEY?.trim()) },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return jsonError('Could not verify journal analysis configuration. Please try again.', 503)
  }
}

async function readBoundedBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader()
  if (!reader) return ''

  const chunks: Uint8Array[] = []
  let byteLength = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    byteLength += value.byteLength
    if (byteLength > MAX_BODY_BYTES) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }

  const body = new Uint8Array(byteLength)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(body)
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return jsonError('This request origin is not allowed.', 403)
      }
    } catch {
      return jsonError('This request origin is not allowed.', 403)
    }
  }
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return jsonError('This request origin is not allowed.', 403)
  }

  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return jsonError('Send the transcript as JSON.', 415)
  }

  const contentLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonError('The request is too large.', 413)
  }

  let rawBody: string | null
  try {
    rawBody = await readBoundedBody(request)
  } catch {
    return jsonError('Could not read the request body.', 400)
  }
  if (rawBody === null) {
    return jsonError('The request is too large.', 413)
  }

  let body: unknown
  try {
    body = JSON.parse(rawBody)
  } catch {
    return jsonError('The request must contain valid JSON.', 400)
  }

  const parsed = requestSchema.safeParse(body)
  if (!parsed.success || !isValidDateKey(parsed.data.date)) {
    return jsonError(`Enter a transcript of up to ${NOTE_MAX_LENGTH} characters and a valid entry date.`, 400)
  }

  let supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>
  try {
    supabase = await createServerSupabaseClient()
  } catch {
    return jsonError('Could not establish a secure journal session. Please try again.', 503)
  }
  if (!supabase) {
    return jsonError('Journal analysis requires a configured Supabase session.', 503)
  }
  let userId: string
  try {
    const auth = await supabase.auth.getUser()
    if (auth.error || !auth.data.user) {
      return jsonError('Sign in to analyze a journal entry.', 401)
    }
    userId = auth.data.user.id
  } catch {
    return jsonError('Could not verify your journal session. Please try again.', 503)
  }

  let aiAnalysisEnabled = false
  try {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('ai_analysis_enabled')
      .eq('id', userId)
      .maybeSingle()
    if (error) {
      return jsonError('Could not verify your AI privacy setting. Please try again.', 503)
    }
    aiAnalysisEnabled = profile?.ai_analysis_enabled === true
  } catch {
    return jsonError('Could not verify your AI privacy setting. Please try again.', 503)
  }
  if (!aiAnalysisEnabled) {
    return jsonError('Enable Gemini analysis in Privacy Settings before analyzing an entry.', 403)
  }

  const retryAfterSeconds = consumeRateLimit(userId)
  if (retryAfterSeconds > 0) {
    return jsonError('Analysis is temporarily rate-limited. Please try again shortly.', 429, {
      'Retry-After': String(retryAfterSeconds),
    })
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  if (!apiKey) {
    return jsonError('AI analysis is not configured. Add GEMINI_API_KEY to the server environment.', 501)
  }

  try {
    const { data: connection, error: connectionError } = await supabase
      .from('health_connections')
      .select('granted_categories')
      .eq('user_id', userId)
      .eq('provider', 'android-health-connect')
      .maybeSingle()
    if (connectionError) {
      return jsonError('Could not load your health-data permissions. Please try again.', 503)
    }

    const grantedCategories = new Set<string>(connection?.granted_categories ?? [])
    let importedRecords: ImportedHealthRow[] = []
    if (grantedCategories.size > 0) {
      try {
        importedRecords = await fetchImportedHealthRecords(supabase, userId, parsed.data.date, parsed.data.date)
      } catch (error) {
        console.error(
          'Could not load selected-date health context:',
          error instanceof Error ? error.name : 'Unknown error',
        )
        return jsonError('Could not load wellness data for the selected date. Please try again.', 503)
      }
    }
    const permittedRecords = importedRecords.filter((record) => grantedCategories.has(record.data_type))
    const summary = summarizeHealthRecords(permittedRecords)
    const wellnessData = {
      sleep_total_minutes: summary.sleepTotalMinutes,
      steps_total: summary.stepsTotal,
      activity_total_minutes: summary.activityTotalMinutes,
      heart_rate_average_bpm: summary.heartRateAverageBpm,
    }
    const hasWellnessData = Object.values(wellnessData).some((value) => value !== null)

    const analysis = await analyzeJournalEntry({
      transcript: parsed.data.transcript,
      date: parsed.data.date,
      wellnessData: hasWellnessData ? wellnessData : null,
    })

    return NextResponse.json(analysis, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    if (error instanceof JournalAnalysisServiceError) {
      console.error('Gemini journal analysis failed:', error.code)
      switch (error.code) {
        case 'missing_api_key':
          return jsonError('AI analysis is not configured. Add GEMINI_API_KEY to the server environment.', 501)
        case 'invalid_api_key':
          return jsonError('Gemini credentials are not configured correctly. Please contact the app administrator.', 503)
        case 'rate_limited':
          return jsonError('Gemini is temporarily rate-limiting requests. Please try again shortly.', 429)
        case 'timeout':
          return jsonError('Analysis took too long. Please try again.', 504)
        case 'network':
          return jsonError('Could not reach the analysis service. Please try again.', 503)
        case 'invalid_response':
          return jsonError('The analysis response could not be validated. Please try again.', 502)
        case 'provider':
          return jsonError('Journal analysis is temporarily unavailable. Please try again.', 502)
      }
    }
    console.error(
      'Gemini journal analysis failed:',
      error instanceof Error ? error.name : 'Unknown error',
    )
    return jsonError('Journal analysis is temporarily unavailable. Please try again.', 502)
  }
}
