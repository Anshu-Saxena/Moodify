import type { SupabaseClient, User } from '@supabase/supabase-js'
import { getMood } from '@/lib/moods'
import type { EntrySource, JournalEntry, MoodValue, NewEntryInput } from '@/lib/types'

export interface ProfileRecord {
  id: string
  display_name: string
  timezone: string
  onboarding_completed: boolean
  created_at: string
  updated_at: string
}

interface MoodEntryRow {
  id: string
  user_id: string
  mood_score: number
  mood_label: string
  entry_date: string
  journal_text: string
  tags: string[] | null
  source: EntrySource
  created_at: string
  updated_at: string
}

export function rowToJournalEntry(row: MoodEntryRow): JournalEntry {
  return {
    id: row.id,
    date: row.entry_date,
    mood: row.mood_score as MoodValue,
    tags: row.tags ?? [],
    note: row.journal_text ?? '',
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sample: false,
  }
}

export async function ensureProfile(supabase: SupabaseClient, user: User): Promise<ProfileRecord | null> {
  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('id, display_name, timezone, onboarding_completed, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle()

  if (fetchError) throw fetchError
  if (existing) return existing as ProfileRecord

  const meta = user.user_metadata ?? {}
  const displayName = typeof meta.display_name === 'string' ? meta.display_name.trim() : ''
  const timezone =
    typeof meta.timezone === 'string' && meta.timezone.trim()
      ? meta.timezone.trim()
      : Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: user.id,
        display_name: displayName,
        timezone,
      },
      { onConflict: 'id' },
    )
    .select('id, display_name, timezone, onboarding_completed, created_at, updated_at')
    .single()

  if (insertError) throw insertError
  return inserted as ProfileRecord
}

export async function updateProfile(
  supabase: SupabaseClient,
  userId: string,
  patch: Partial<Pick<ProfileRecord, 'display_name' | 'timezone' | 'onboarding_completed'>>,
): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId)
  if (error) throw error
}

export async function fetchMoodEntries(supabase: SupabaseClient, userId: string): Promise<JournalEntry[]> {
  const { data, error } = await supabase
    .from('mood_entries')
    .select('id, user_id, mood_score, mood_label, entry_date, journal_text, tags, source, created_at, updated_at')
    .eq('user_id', userId)
    .order('entry_date', { ascending: false })
    .order('updated_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as MoodEntryRow[]).map(rowToJournalEntry)
}

export async function upsertDailyCheckin(
  supabase: SupabaseClient,
  userId: string,
  date: string,
  input: NewEntryInput,
): Promise<JournalEntry> {
  const moodLabel = getMood(input.mood).label

  const { data: existing, error: lookupError } = await supabase
    .from('mood_entries')
    .select('id')
    .eq('user_id', userId)
    .eq('entry_date', date)
    .eq('source', 'checkin')
    .maybeSingle()

  if (lookupError) throw lookupError

  if (existing?.id) {
    const { data: updated, error: updateError } = await supabase
      .from('mood_entries')
      .update({
        mood_score: input.mood,
        mood_label: moodLabel,
        journal_text: input.note,
        tags: input.tags,
      })
      .eq('id', existing.id)
      .eq('user_id', userId)
      .select('id, user_id, mood_score, mood_label, entry_date, journal_text, tags, source, created_at, updated_at')
      .single()

    if (updateError) throw updateError
    return rowToJournalEntry(updated as MoodEntryRow)
  }

  const { data: inserted, error: insertError } = await supabase
    .from('mood_entries')
    .insert({
      user_id: userId,
      entry_date: date,
      mood_score: input.mood,
      mood_label: moodLabel,
      journal_text: input.note,
      tags: input.tags,
      source: 'checkin',
    })
    .select('id, user_id, mood_score, mood_label, entry_date, journal_text, tags, source, created_at, updated_at')
    .single()

  if (insertError) throw insertError
  return rowToJournalEntry(inserted as MoodEntryRow)
}

export async function createMoodEntry(
  supabase: SupabaseClient,
  userId: string,
  date: string,
  input: NewEntryInput,
  source: EntrySource = 'checkin',
): Promise<JournalEntry> {
  const moodLabel = getMood(input.mood).label
  const { data, error } = await supabase
    .from('mood_entries')
    .insert({
      user_id: userId,
      entry_date: date,
      mood_score: input.mood,
      mood_label: moodLabel,
      journal_text: input.note,
      tags: input.tags,
      source,
    })
    .select('id, user_id, mood_score, mood_label, entry_date, journal_text, tags, source, created_at, updated_at')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new Error('An entry already exists for this date')
    }
    throw error
  }
  return rowToJournalEntry(data as MoodEntryRow)
}

export async function updateMoodEntry(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  date: string,
  input: NewEntryInput,
): Promise<JournalEntry> {
  const moodLabel = getMood(input.mood).label
  const { data, error } = await supabase
    .from('mood_entries')
    .update({
      entry_date: date,
      mood_score: input.mood,
      mood_label: moodLabel,
      journal_text: input.note,
      tags: input.tags,
    })
    .eq('id', id)
    .eq('user_id', userId)
    .select('id, user_id, mood_score, mood_label, entry_date, journal_text, tags, source, created_at, updated_at')
    .single()

  if (error) {
    if (error.code === '23505') {
      throw new Error('An entry already exists for this date')
    }
    throw error
  }
  return rowToJournalEntry(data as MoodEntryRow)
}

export async function deleteMoodEntry(supabase: SupabaseClient, userId: string, id: string): Promise<void> {
  const { error } = await supabase.from('mood_entries').delete().eq('id', id).eq('user_id', userId)
  if (error) throw error
}

export async function deleteAllMoodEntries(supabase: SupabaseClient, userId: string): Promise<void> {
  const { error } = await supabase.from('mood_entries').delete().eq('user_id', userId)
  if (error) throw error
}
