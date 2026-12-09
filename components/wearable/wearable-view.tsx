'use client'

import { useState } from 'react'
import { Activity, Footprints, HeartPulse, Loader2, Moon, RefreshCw, Unplug, Watch } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { formatTime } from '@/lib/dates'
import { METRIC_LABELS, formatDurationShort } from '@/lib/wearable'
import type { DeviceMetrics, MetricKey } from '@/lib/types'
import { DraftEntry } from './draft-entry'

const METRIC_ICONS: Record<MetricKey, typeof Moon> = {
  sleep: Moon,
  steps: Footprints,
  activity: Activity,
  heartRate: HeartPulse,
}

function metricValue(key: MetricKey, metrics: DeviceMetrics): string {
  switch (key) {
    case 'sleep':
      return formatDurationShort(metrics.sleepMinutes)
    case 'steps':
      return metrics.steps.toLocaleString('en-GB')
    case 'activity':
      return `${metrics.activeMinutes} min`
    case 'heartRate':
      return `${metrics.restingHeartRate} / ${metrics.averageHeartRate} bpm`
  }
}

export function WearableView() {
  const { ready, device, loadDemoDevice, syncDevice, disconnectDevice, setPermission } = useMoodNest()
  const [syncing, setSyncing] = useState(false)

  if (!ready) return <PageSkeleton label="Loading wearable sync" />

  async function handleSync() {
    setSyncing(true)
    try {
      await syncDevice()
      toast.success('Device data updated', { description: 'This is sample data for the demo.' })
    } catch {
      toast.error('We could not sync your device', { description: 'Please try again.' })
    } finally {
      setSyncing(false)
    }
  }

  const connected = device.status !== 'disconnected'
  const keys = Object.keys(METRIC_LABELS) as MetricKey[]

  return (
    <>
      <PageHeader
        title="Wearable Sync"
        description="Bring in a daily summary from a wearable to help you remember the day. It never decides how you felt."
      />

      {!connected ? (
        <section aria-labelledby="connect-heading" className="max-w-2xl rounded-xl border bg-card p-6 sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-full bg-secondary" aria-hidden>
            <Watch className="size-5 text-primary" />
          </span>
          <h2 id="connect-heading" className="mt-4 text-2xl font-medium">
            No device connected
          </h2>
          <p className="mt-2 text-pretty text-muted-foreground">
            Real device connections are not available in this version. You can load a demo device with sample sleep,
            steps, activity and heart-rate summaries to see how a synced draft works.
          </p>
          <Button type="button" size="lg" className="mt-6 h-11 px-5" onClick={loadDemoDevice}>
            Load demo device
          </Button>
        </section>
      ) : (
        <div className="space-y-12">
          <section aria-labelledby="device-heading" className="flex flex-col gap-4 border-b pb-8 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex size-11 items-center justify-center rounded-full bg-secondary" aria-hidden>
                <Watch className="size-5 text-primary" />
              </span>
              <div>
                <h2 id="device-heading" className="text-xl font-medium">
                  {device.name}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Demo device
                  {device.lastSyncedAt ? `, last synced at ${formatTime(device.lastSyncedAt)}` : ', not synced yet'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={handleSync} disabled={syncing}>
                {syncing ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                {syncing ? 'Syncing...' : 'Sync now'}
              </Button>
              <Button type="button" variant="outline" onClick={disconnectDevice}>
                <Unplug aria-hidden />
                Disconnect
              </Button>
            </div>
          </section>

          <section aria-labelledby="share-heading">
            <h2 id="share-heading" className="text-2xl font-medium">
              What MOODIFY can use
            </h2>
            <p className="mt-1 mb-5 text-muted-foreground">Turn off anything you do not want included in a draft.</p>
            <ul className="divide-y rounded-xl border bg-card">
              {keys.map((key) => {
                const Icon = METRIC_ICONS[key]
                const allowed = device.permissions[key]
                const labelId = `perm-${key}`
                return (
                  <li key={key} className="flex items-center gap-4 p-4">
                    <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p id={labelId} className="font-medium">
                        {METRIC_LABELS[key].label}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {allowed && device.metrics ? `Today: ${metricValue(key, device.metrics)}. ` : ''}
                        {METRIC_LABELS[key].description}
                      </p>
                    </div>
                    <Switch
                      checked={allowed}
                      onCheckedChange={(checked) => setPermission(key, checked)}
                      aria-labelledby={labelId}
                    />
                  </li>
                )
              })}
            </ul>
          </section>

          {device.metrics ? (
            <DraftEntry metrics={device.metrics} permissions={device.permissions} />
          ) : (
            <p className="text-muted-foreground">Sync your device to see today&apos;s summary and a journal draft.</p>
          )}
        </div>
      )}
    </>
  )
}
