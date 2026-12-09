import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  HealthConnectionStatus,
  HealthDataCategory,
  HealthProviderId,
  NormalizedHealthRecord,
} from '@/lib/health/types'

export interface HealthConnectionRecord {
  id: string
  user_id: string
  provider: HealthProviderId
  status: HealthConnectionStatus
  selected_categories: HealthDataCategory[]
  granted_categories: HealthDataCategory[]
  last_synced_at: string | null
  last_error: string | null
  updated_at: string
}

export interface ImportedHealthRow {
  id: string
  provider: HealthProviderId
  source_record_id: string
  data_type: HealthDataCategory
  value: number
  unit: string
  recorded_at: string
  entry_date: string
}

export interface ImportedHealthSummary {
  totalRecords: number
  sleepTotalMinutes: number | null
  stepsTotal: number | null
  activityTotalMinutes: number | null
  heartRateAverageBpm: number | null
  countsByType: Record<HealthDataCategory, number>
}

export async function fetchHealthConnection(
  supabase: SupabaseClient,
  userId: string,
  provider: HealthProviderId,
): Promise<HealthConnectionRecord | null> {
  const { data, error } = await supabase
    .from('health_connections')
    .select(
      'id, user_id, provider, status, selected_categories, granted_categories, last_synced_at, last_error, updated_at',
    )
    .eq('user_id', userId)
    .eq('provider', provider)
    .maybeSingle()

  if (error) throw error
  return data as HealthConnectionRecord | null
}

export async function upsertHealthConnection(
  supabase: SupabaseClient,
  userId: string,
  provider: HealthProviderId,
  patch: {
    status: HealthConnectionStatus
    selected_categories: HealthDataCategory[]
    granted_categories?: HealthDataCategory[]
    last_synced_at?: string | null
    last_error?: string | null
  },
): Promise<HealthConnectionRecord> {
  const { data, error } = await supabase
    .from('health_connections')
    .upsert(
      {
        user_id: userId,
        provider,
        status: patch.status,
        selected_categories: patch.selected_categories,
        granted_categories: patch.granted_categories ?? [],
        last_synced_at: patch.last_synced_at ?? null,
        last_error: patch.last_error ?? null,
      },
      { onConflict: 'user_id,provider' },
    )
    .select(
      'id, user_id, provider, status, selected_categories, granted_categories, last_synced_at, last_error, updated_at',
    )
    .single()

  if (error) throw error
  return data as HealthConnectionRecord
}

export async function disconnectHealthConnection(
  supabase: SupabaseClient,
  userId: string,
  provider: HealthProviderId,
): Promise<void> {
  const { error } = await supabase
    .from('health_connections')
    .delete()
    .eq('user_id', userId)
    .eq('provider', provider)

  if (error) throw error
}

export async function importHealthRecords(
  supabase: SupabaseClient,
  userId: string,
  records: NormalizedHealthRecord[],
): Promise<{ insertedCount: number; skippedCount: number }> {
  if (records.length === 0) {
    return { insertedCount: 0, skippedCount: 0 }
  }

  const rows = records.map((record) => ({
    user_id: userId,
    provider: record.provider,
    source_record_id: record.sourceRecordId,
    data_type: record.dataType,
    value: record.value,
    unit: record.unit,
    recorded_at: record.recordedAt,
    entry_date: record.entryDate,
  }))

  const { data, error } = await supabase
    .from('health_records')
    .upsert(rows, {
      onConflict: 'user_id,provider,source_record_id,data_type',
      ignoreDuplicates: true,
    })
    .select('id')

  if (error) throw error

  const insertedCount = data?.length ?? 0
  return {
    insertedCount,
    skippedCount: Math.max(0, records.length - insertedCount),
  }
}

export async function fetchImportedHealthRecords(
  supabase: SupabaseClient,
  userId: string,
  fromDate: string,
  toDate: string,
): Promise<ImportedHealthRow[]> {
  const { data, error } = await supabase
    .from('health_records')
    .select('id, provider, source_record_id, data_type, value, unit, recorded_at, entry_date')
    .eq('user_id', userId)
    .gte('entry_date', fromDate)
    .lte('entry_date', toDate)
    .order('entry_date', { ascending: false })
    .order('recorded_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as ImportedHealthRow[]
}

export function summarizeHealthRecords(rows: ImportedHealthRow[]): ImportedHealthSummary {
  const countsByType: Record<HealthDataCategory, number> = {
    sleep: 0,
    steps: 0,
    activity: 0,
    heart_rate: 0,
  }

  let sleepSum = 0
  let stepsSum = 0
  let activitySum = 0
  let heartRateSum = 0

  for (const row of rows) {
    const numericValue = Number(row.value)
    if (!Number.isFinite(numericValue)) continue
    countsByType[row.data_type] += 1
    switch (row.data_type) {
      case 'sleep':
        sleepSum += numericValue
        break
      case 'steps':
        stepsSum += numericValue
        break
      case 'activity':
        activitySum += numericValue
        break
      case 'heart_rate':
        heartRateSum += numericValue
        break
    }
  }

  return {
    totalRecords: rows.length,
    sleepTotalMinutes: countsByType.sleep > 0 ? Math.round(sleepSum) : null,
    stepsTotal: countsByType.steps > 0 ? Math.round(stepsSum) : null,
    activityTotalMinutes: countsByType.activity > 0 ? Math.round(activitySum) : null,
    heartRateAverageBpm:
      countsByType.heart_rate > 0 ? Math.round(heartRateSum / countsByType.heart_rate) : null,
    countsByType,
  }
}
