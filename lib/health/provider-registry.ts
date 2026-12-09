import { AndroidHealthConnectAdapter } from './android-health-connect'
import type { HealthProviderAdapter, HealthProviderId } from './types'

const PROVIDERS: Record<HealthProviderId, HealthProviderAdapter> = {
  'android-health-connect': new AndroidHealthConnectAdapter(),
}

export function getHealthProvider(id: HealthProviderId): HealthProviderAdapter {
  return PROVIDERS[id]
}

export function listHealthProviders(): HealthProviderAdapter[] {
  return Object.values(PROVIDERS)
}
