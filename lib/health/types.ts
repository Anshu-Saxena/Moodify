export type HealthProviderId = 'android-health-connect'

export type HealthConnectionStatus =
  | 'not_connected'
  | 'connecting'
  | 'connected'
  | 'permission_denied'
  | 'error'

export type HealthDataCategory = 'sleep' | 'steps' | 'activity' | 'heart_rate'

export interface HealthCategoryMeta {
  key: HealthDataCategory
  label: string
  why: string
  unit: string
}

export const HEALTH_CATEGORIES: HealthCategoryMeta[] = [
  {
    key: 'sleep',
    label: 'Sleep duration & sessions',
    why: 'Helps you see how rest relates to your daily mood entries.',
    unit: 'min',
  },
  {
    key: 'steps',
    label: 'Steps',
    why: 'Gives simple daily movement context without tracking exact routes.',
    unit: 'steps',
  },
  {
    key: 'activity',
    label: 'Physical activity & workouts',
    why: 'Captures active minutes or workout duration for your selected dates.',
    unit: 'min',
  },
  {
    key: 'heart_rate',
    label: 'Heart rate summary',
    why: 'Optional resting or average bpm summary when supported by your device.',
    unit: 'bpm',
  },
]

export interface NormalizedHealthRecord {
  sourceRecordId: string
  provider: HealthProviderId
  dataType: HealthDataCategory
  value: number
  unit: string
  recordedAt: string
  entryDate: string
}

export interface HealthPermissionResult {
  status: 'connected' | 'permission_denied' | 'unavailable' | 'error'
  grantedCategories: HealthDataCategory[]
  message?: string
}

export interface HealthSyncResult {
  status: 'ok' | 'permission_denied' | 'disconnected' | 'unavailable' | 'error'
  records: NormalizedHealthRecord[]
  message?: string
}

export interface HealthProviderAdapter {
  id: HealthProviderId
  name: string
  platformNote: string
  isAvailable: () => Promise<boolean>
  requestPermissions: (categories: HealthDataCategory[]) => Promise<HealthPermissionResult>
  fetchRecords: (
    categories: HealthDataCategory[],
    fromDate: string,
    toDate: string,
  ) => Promise<HealthSyncResult>
  disconnect: () => Promise<void>
}
