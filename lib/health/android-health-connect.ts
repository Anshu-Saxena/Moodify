import { toDateKey } from '@/lib/dates'
import type {
  HealthDataCategory,
  HealthPermissionResult,
  HealthProviderAdapter,
  HealthSyncResult,
  NormalizedHealthRecord,
} from './types'

interface NativeHealthConnectRecord {
  id?: string
  type?: string
  value?: number
  unit?: string
  startTime?: string
  endTime?: string
  time?: string
}

interface CapacitorHealthConnectPlugin {
  checkAvailability?: () => Promise<{ available: boolean; reason?: string }>
  requestPermissions?: (options: {
    read: HealthDataCategory[]
  }) => Promise<{ granted: HealthDataCategory[]; denied?: HealthDataCategory[] }>
  readRecords?: (options: {
    types: HealthDataCategory[]
    startDate: string
    endDate: string
  }) => Promise<{ records: NativeHealthConnectRecord[] }>
  revokeAllPermissions?: () => Promise<void>
}

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean
    getPlatform?: () => string
    Plugins?: {
      HealthConnect?: CapacitorHealthConnectPlugin
    }
  }
}

function getNativeHealthConnectPlugin(): CapacitorHealthConnectPlugin | null {
  if (typeof window === 'undefined') return null
  const cap = (window as CapacitorWindow).Capacitor
  if (!cap?.isNativePlatform?.()) return null
  if (cap.getPlatform && cap.getPlatform() !== 'android') return null
  return cap.Plugins?.HealthConnect ?? null
}

function normalizeRecord(raw: NativeHealthConnectRecord): NormalizedHealthRecord | null {
  if (!raw.id || typeof raw.value !== 'number' || !Number.isFinite(raw.value)) return null
  const dataType = raw.type as HealthDataCategory | undefined
  if (dataType !== 'sleep' && dataType !== 'steps' && dataType !== 'activity' && dataType !== 'heart_rate') {
    return null
  }
  const timestamp = raw.endTime ?? raw.time ?? raw.startTime
  if (!timestamp) return null
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) return null

  const defaultUnit =
    dataType === 'steps' ? 'steps' : dataType === 'heart_rate' ? 'bpm' : 'min'

  return {
    sourceRecordId: raw.id,
    provider: 'android-health-connect',
    dataType,
    value: raw.value,
    unit: raw.unit || defaultUnit,
    recordedAt: parsed.toISOString(),
    entryDate: toDateKey(parsed),
  }
}

export class AndroidHealthConnectAdapter implements HealthProviderAdapter {
  readonly id = 'android-health-connect' as const
  readonly name = 'Android Health Connect'
  readonly platformNote =
    'Requires MOODIFY running inside the Android Capacitor wrapper with Health Connect installed. Standard web browsers cannot read Health Connect directly.'

  async isAvailable(): Promise<boolean> {
    const plugin = getNativeHealthConnectPlugin()
    if (!plugin?.checkAvailability) return false
    try {
      const res = await plugin.checkAvailability()
      return Boolean(res.available)
    } catch {
      return false
    }
  }

  async requestPermissions(categories: HealthDataCategory[]): Promise<HealthPermissionResult> {
    if (categories.length === 0) {
      return {
        status: 'error',
        grantedCategories: [],
        message: 'Select at least one data category before connecting.',
      }
    }

    const plugin = getNativeHealthConnectPlugin()
    if (!plugin?.requestPermissions) {
      return {
        status: 'unavailable',
        grantedCategories: [],
        message:
          'Android Health Connect is not available in a standard web browser. Open MOODIFY in the Android Capacitor app to grant Health Connect permissions.',
      }
    }

    try {
      const available = await this.isAvailable()
      if (!available) {
        return {
          status: 'unavailable',
          grantedCategories: [],
          message: 'Health Connect is not installed or unavailable on this Android device.',
        }
      }

      const result = await plugin.requestPermissions({ read: categories })
      const granted = (result.granted ?? []).filter((c) => categories.includes(c))
      if (granted.length === 0) {
        return {
          status: 'permission_denied',
          grantedCategories: [],
          message: 'Health Connect permissions were denied. You can grant them in Health Connect settings and try again.',
        }
      }

      return {
        status: 'connected',
        grantedCategories: granted,
      }
    } catch (err) {
      return {
        status: 'error',
        grantedCategories: [],
        message: err instanceof Error ? err.message : 'Could not request Health Connect permissions.',
      }
    }
  }

  async fetchRecords(
    categories: HealthDataCategory[],
    fromDate: string,
    toDate: string,
  ): Promise<HealthSyncResult> {
    if (categories.length === 0) {
      return { status: 'ok', records: [], message: 'No data categories selected for import.' }
    }

    const plugin = getNativeHealthConnectPlugin()
    if (!plugin?.readRecords) {
      return {
        status: 'unavailable',
        records: [],
        message:
          'Cannot sync from a standard web browser. Open MOODIFY in the Android Capacitor app to import Health Connect records.',
      }
    }

    try {
      const response = await plugin.readRecords({
        types: categories,
        startDate: `${fromDate}T00:00:00.000Z`,
        endDate: `${toDate}T23:59:59.999Z`,
      })

      const normalized = (response.records ?? [])
        .map(normalizeRecord)
        .filter((record): record is NormalizedHealthRecord => record !== null)

      return {
        status: 'ok',
        records: normalized,
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to read Health Connect records.'
      if (/permission|security|denied/i.test(message)) {
        return {
          status: 'permission_denied',
          records: [],
          message: 'Health Connect permissions were revoked. Reconnect to grant access again.',
        }
      }
      return {
        status: 'error',
        records: [],
        message,
      }
    }
  }

  async disconnect(): Promise<void> {
    const plugin = getNativeHealthConnectPlugin()
    if (plugin?.revokeAllPermissions) {
      try {
        await plugin.revokeAllPermissions()
      } catch {
        // Disconnection still removes the app-side integration even if OS revocation throws.
      }
    }
  }
}
