export type MoodValue = 1 | 2 | 3 | 4 | 5

export type EntrySource = 'checkin' | 'device'

export interface JournalAIAnalysis {
  confidence: 'low' | 'medium' | 'high'
  evidence: string[]
  importantEvents?: string[]
  sleepObservation?: string
  activityObservation?: string
  gentleReflection?: string
}

export interface JournalEntry {
  id: string
  /** Local calendar day, YYYY-MM-DD */
  date: string
  mood: MoodValue
  tags: string[]
  note: string
  title?: string
  emotions?: string[]
  activities?: string[]
  aiAnalysis?: JournalAIAnalysis
  source: EntrySource
  /** ISO timestamp */
  createdAt?: string
  /** ISO timestamp */
  updatedAt: string
  /** True for demo entries that were not written by the person using the app */
  sample?: boolean
}

export type NewEntryInput = Pick<JournalEntry, 'mood' | 'tags' | 'note'> &
  Partial<Pick<JournalEntry, 'title' | 'emotions' | 'activities' | 'aiAnalysis'>>

export type UpdateEntryInput = NewEntryInput & { date?: string }

export interface ReminderSettings {
  enabled: boolean
  /** HH:MM, 24 hour */
  time: string
}

export type MetricKey = 'sleep' | 'steps' | 'activity' | 'heartRate'

export interface DeviceMetrics {
  sleepMinutes: number
  steps: number
  activeMinutes: number
  restingHeartRate: number
  averageHeartRate: number
}

export type DeviceStatus = 'disconnected' | 'demo'

export interface DeviceState {
  status: DeviceStatus
  name: string
  /** ISO timestamp */
  lastSyncedAt: string | null
  metrics: DeviceMetrics | null
  permissions: Record<MetricKey, boolean>
}
