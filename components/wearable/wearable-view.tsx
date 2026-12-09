'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Footprints,
  HeartPulse,
  Info,
  Loader2,
  Moon,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Unplug,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { addDays, formatDateTime, formatLongDate } from '@/lib/dates'
import { getHealthProvider } from '@/lib/health/provider-registry'
import {
  HEALTH_CATEGORIES,
  type HealthConnectionStatus,
  type HealthDataCategory,
} from '@/lib/health/types'
import { createClient } from '@/lib/supabase/client'
import {
  disconnectHealthConnection,
  fetchHealthConnection,
  fetchImportedHealthRecords,
  importHealthRecords,
  summarizeHealthRecords,
  upsertHealthConnection,
  type ImportedHealthRow,
} from '@/lib/supabase/health-service'
import { cn } from '@/lib/utils'
import { formatDurationShort } from '@/lib/wearable'

const CATEGORY_ICONS: Record<HealthDataCategory, typeof Moon> = {
  sleep: Moon,
  steps: Footprints,
  activity: Activity,
  heart_rate: HeartPulse,
}

const STATUS_META: Record<
  HealthConnectionStatus,
  { label: string; toneClass: string; Icon: typeof Smartphone }
> = {
  not_connected: {
    label: 'Not connected',
    toneClass: 'bg-muted text-muted-foreground border-border',
    Icon: Smartphone,
  },
  connecting: {
    label: 'Connecting',
    toneClass: 'bg-secondary text-foreground border-sage/60',
    Icon: Loader2,
  },
  connected: {
    label: 'Connected',
    toneClass: 'bg-secondary text-primary border-sage',
    Icon: CheckCircle2,
  },
  permission_denied: {
    label: 'Permission denied',
    toneClass: 'bg-destructive/10 text-destructive border-destructive/30',
    Icon: ShieldAlert,
  },
  error: {
    label: 'Error',
    toneClass: 'bg-destructive/10 text-destructive border-destructive/30',
    Icon: AlertCircle,
  },
}

const DEFAULT_CATEGORIES: HealthDataCategory[] = ['sleep', 'steps', 'activity']

export function WearableView() {
  const { ready, todayKey, authUser, isSupabaseMode } = useMoodNest()
  const provider = useMemo(() => getHealthProvider('android-health-connect'), [])

  const [nativeAvailable, setNativeAvailable] = useState<boolean | null>(null)
  const [status, setStatus] = useState<HealthConnectionStatus>('not_connected')
  const [selectedCategories, setSelectedCategories] = useState<HealthDataCategory[]>(DEFAULT_CATEGORIES)
  const [grantedCategories, setGrantedCategories] = useState<HealthDataCategory[]>([])
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [loadingConnection, setLoadingConnection] = useState(true)
  const [syncing, setSyncing] = useState(false)

  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [importedRows, setImportedRows] = useState<ImportedHealthRow[]>([])
  const [loadingRecords, setLoadingRecords] = useState(false)

  useEffect(() => {
    if (!todayKey) return
    setToDate((prev) => prev || todayKey)
    setFromDate((prev) => prev || addDays(todayKey, -6))
  }, [todayKey])

  const loadImportedRecords = useCallback(
    async (start: string, end: string) => {
      if (!isSupabaseMode || !authUser || !start || !end) {
        setImportedRows([])
        return
      }
      const supabase = createClient()
      if (!supabase) return

      setLoadingRecords(true)
      try {
        const rows = await fetchImportedHealthRecords(supabase, authUser.id, start, end)
        setImportedRows(rows)
      } catch {
        toast.error('Could not load imported health records')
      } finally {
        setLoadingRecords(false)
      }
    },
    [isSupabaseMode, authUser],
  )

  useEffect(() => {
    if (!ready) return
    let active = true

    async function hydrate() {
      const available = await provider.isAvailable()
      if (!active) return
      setNativeAvailable(available)

      if (!isSupabaseMode || !authUser) {
        setLoadingConnection(false)
        return
      }

      const supabase = createClient()
      if (!supabase) {
        setLoadingConnection(false)
        return
      }

      try {
        const conn = await fetchHealthConnection(supabase, authUser.id, provider.id)
        if (!active) return
        if (conn) {
          setStatus(conn.status)
          if (conn.selected_categories.length > 0) {
            setSelectedCategories(conn.selected_categories)
          }
          setGrantedCategories(conn.granted_categories)
          setLastSyncedAt(conn.last_synced_at)
          setStatusMessage(conn.last_error)
        }
      } catch {
        if (active) {
          setStatus('error')
          setStatusMessage('Could not load your saved device connection.')
        }
      } finally {
        if (active) setLoadingConnection(false)
      }
    }

    void hydrate()
    return () => {
      active = false
    }
  }, [ready, provider, isSupabaseMode, authUser])

  useEffect(() => {
    if (ready && fromDate && toDate && fromDate <= toDate) {
      void loadImportedRecords(fromDate, toDate)
    }
  }, [ready, fromDate, toDate, loadImportedRecords])

  if (!ready || loadingConnection) return <PageSkeleton label="Loading health device sync" />

  const summary = summarizeHealthRecords(importedRows)
  const statusMeta = STATUS_META[status]
  const StatusIcon = statusMeta.Icon

  function toggleCategory(key: HealthDataCategory, checked: boolean) {
    setSelectedCategories((prev) => {
      if (checked) return prev.includes(key) ? prev : [...prev, key]
      return prev.filter((item) => item !== key)
    })
  }

  async function persistConnection(patch: {
    status: HealthConnectionStatus
    selected_categories: HealthDataCategory[]
    granted_categories?: HealthDataCategory[]
    last_synced_at?: string | null
    last_error?: string | null
  }) {
    if (!isSupabaseMode || !authUser) return
    const supabase = createClient()
    if (!supabase) return
    try {
      await upsertHealthConnection(supabase, authUser.id, provider.id, patch)
    } catch {
      // Surface only when primary action fails; state remains updated locally.
    }
  }

  async function handleConnect() {
    if (selectedCategories.length === 0) {
      setStatus('error')
      setStatusMessage('Select at least one data category to request permissions.')
      return
    }

    setStatus('connecting')
    setStatusMessage(null)

    const result = await provider.requestPermissions(selectedCategories)

    if (result.status === 'connected') {
      setStatus('connected')
      setGrantedCategories(result.grantedCategories)
      setStatusMessage(null)
      await persistConnection({
        status: 'connected',
        selected_categories: selectedCategories,
        granted_categories: result.grantedCategories,
        last_synced_at: lastSyncedAt,
        last_error: null,
      })
      toast.success('Android Health Connect connected')
      return
    }

    if (result.status === 'permission_denied') {
      setStatus('permission_denied')
      setGrantedCategories([])
      setStatusMessage(result.message ?? 'Health Connect permissions were denied.')
      await persistConnection({
        status: 'permission_denied',
        selected_categories: selectedCategories,
        granted_categories: [],
        last_synced_at: lastSyncedAt,
        last_error: result.message ?? 'Permission denied',
      })
      toast.error('Permissions denied')
      return
    }

    setStatus('error')
    setStatusMessage(result.message ?? 'Could not connect to Android Health Connect.')
    await persistConnection({
      status: 'error',
      selected_categories: selectedCategories,
      granted_categories: [],
      last_synced_at: lastSyncedAt,
      last_error: result.message ?? 'Connection error',
    })
    toast.error('Connection unavailable', { description: result.message })
  }

  async function handleSyncNow() {
    if (status !== 'connected') {
      setStatus('error')
      setStatusMessage('Connect Android Health Connect before syncing.')
      return
    }
    if (!fromDate || !toDate || fromDate > toDate) {
      toast.error('Choose a valid date range before syncing')
      return
    }

    const categoriesToImport = selectedCategories.filter((c) => grantedCategories.includes(c))
    if (categoriesToImport.length === 0) {
      toast.info('Select at least one granted category to import')
      return
    }

    setSyncing(true)
    setStatusMessage(null)

    try {
      const result = await provider.fetchRecords(categoriesToImport, fromDate, toDate)

      if (result.status === 'permission_denied') {
        setStatus('permission_denied')
        setGrantedCategories([])
        setStatusMessage(result.message ?? 'Permissions were revoked.')
        await persistConnection({
          status: 'permission_denied',
          selected_categories: selectedCategories,
          granted_categories: [],
          last_synced_at: lastSyncedAt,
          last_error: result.message ?? 'Permissions revoked',
        })
        toast.error('Health Connect permissions revoked')
        return
      }

      if (result.status !== 'ok') {
        setStatus('error')
        setStatusMessage(result.message ?? 'Could not import health records.')
        await persistConnection({
          status: 'error',
          selected_categories: selectedCategories,
          granted_categories: grantedCategories,
          last_synced_at: lastSyncedAt,
          last_error: result.message ?? 'Sync error',
        })
        toast.error('Sync failed', { description: result.message })
        return
      }

      if (!isSupabaseMode || !authUser) {
        toast.error('Sign in with Supabase configured to save imported records')
        return
      }

      const supabase = createClient()
      if (!supabase) return

      const { insertedCount, skippedCount } = await importHealthRecords(supabase, authUser.id, result.records)
      const now = new Date().toISOString()
      setLastSyncedAt(now)
      setStatusMessage(null)
      await persistConnection({
        status: 'connected',
        selected_categories: selectedCategories,
        granted_categories: grantedCategories,
        last_synced_at: now,
        last_error: null,
      })
      await loadImportedRecords(fromDate, toDate)

      if (result.records.length === 0) {
        toast.info('No new health records found for this date range')
      } else {
        toast.success('Health data synced', {
          description: `Imported ${insertedCount} new ${insertedCount === 1 ? 'record' : 'records'}${skippedCount > 0 ? ` (${skippedCount} already imported)` : ''}.`,
        })
      }
    } catch {
      setStatus('error')
      setStatusMessage('Failed to save imported health records. Please try again.')
      toast.error('Could not save imported records')
    } finally {
      setSyncing(false)
    }
  }

  async function handleDisconnect() {
    await provider.disconnect()
    setStatus('not_connected')
    setGrantedCategories([])
    setLastSyncedAt(null)
    setStatusMessage(null)

    if (isSupabaseMode && authUser) {
      const supabase = createClient()
      if (supabase) {
        try {
          await disconnectHealthConnection(supabase, authUser.id, provider.id)
        } catch {
          toast.error('Could not remove connection from server')
          return
        }
      }
    }

    toast.success('Android Health Connect disconnected', {
      description: 'Future imports have been stopped.',
    })
  }

  return (
    <>
      <PageHeader
        title="Wearable Sync"
        description="Connect a supported health platform to import wellness context alongside your journal. MOODIFY never guesses how you feel."
      />

      <div className="max-w-3xl space-y-10">
        {/* 1. Connection Card */}
        <section aria-labelledby="connection-heading" className="rounded-xl border bg-card p-6 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary" aria-hidden>
                <Smartphone className="size-5 text-primary" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 id="connection-heading" className="font-serif text-xl font-medium sm:text-2xl">
                    {provider.name}
                  </h2>
                  <span
                    role="status"
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                      statusMeta.toneClass,
                    )}
                  >
                    <StatusIcon className={cn('size-3.5', status === 'connecting' && 'animate-spin')} aria-hidden />
                    {statusMeta.label}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {lastSyncedAt
                    ? `Last successful sync: ${formatDateTime(lastSyncedAt)}`
                    : 'No successful sync recorded yet.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {status === 'connected' ? (
                <>
                  <Button type="button" variant="outline" onClick={() => void handleSyncNow()} disabled={syncing}>
                    {syncing ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                    {syncing ? 'Syncing...' : 'Sync Now'}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => void handleDisconnect()} disabled={syncing}>
                    <Unplug aria-hidden />
                    Disconnect
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={() => void handleConnect()}
                  disabled={status === 'connecting' || selectedCategories.length === 0}
                >
                  {status === 'connecting' && <Loader2 className="animate-spin" aria-hidden />}
                  {status === 'connecting' ? 'Connecting...' : 'Connect Health Connect'}
                </Button>
              )}
            </div>
          </div>

          {nativeAvailable === false && (
            <div role="note" className="mt-5 flex items-start gap-3 rounded-lg border bg-secondary/50 p-4 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div className="space-y-1 text-pretty">
                <p className="font-medium text-foreground">Web browser environment detected</p>
                <p className="text-muted-foreground">
                  {provider.platformNote} Apple HealthKit is not included in this web/Android integration.
                </p>
              </div>
            </div>
          )}

          {statusMessage && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {statusMessage}
            </p>
          )}
        </section>

        {/* 2. Permissions & Data Categories */}
        <section aria-labelledby="permissions-heading" className="space-y-4">
          <div>
            <h2 id="permissions-heading" className="font-serif text-2xl font-medium">
              What MOODIFY accesses &amp; why
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose only the categories you want MOODIFY to request and import. Records are stored privately under your
              account with source IDs to prevent duplicates.
            </p>
          </div>

          <ul className="divide-y rounded-xl border bg-card">
            {HEALTH_CATEGORIES.map((category) => {
              const Icon = CATEGORY_ICONS[category.key]
              const checked = selectedCategories.includes(category.key)
              const labelId = `health-cat-${category.key}`
              const granted = grantedCategories.includes(category.key)

              return (
                <li key={category.key} className="flex items-start justify-between gap-4 p-4 sm:items-center">
                  <div className="flex items-start gap-3.5">
                    <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p id={labelId} className="font-medium">
                          {category.label}
                        </p>
                        {status === 'connected' && (
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                            {granted ? 'Granted' : 'Not granted'}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{category.why}</p>
                    </div>
                  </div>
                  <Switch
                    checked={checked}
                    onCheckedChange={(next) => toggleCategory(category.key, next)}
                    aria-labelledby={labelId}
                  />
                </li>
              )
            })}
          </ul>
        </section>

        {/* 3. Date Range & Imported Data Summary */}
        <section aria-labelledby="imported-heading" className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 id="imported-heading" className="font-serif text-2xl font-medium">
                Imported data summary
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Showing real records imported into your account for the selected dates.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                From
                <Input
                  type="date"
                  value={fromDate}
                  max={toDate || todayKey}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-9 w-40 bg-card"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                To
                <Input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  max={todayKey}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-9 w-40 bg-card"
                />
              </label>
            </div>
          </div>

          {!isSupabaseMode || !authUser ? (
            <div className="rounded-xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
              Sign in with Supabase configured to store and view imported health records for your account.
            </div>
          ) : loadingRecords ? (
            <div className="rounded-xl border bg-card p-6 text-sm text-muted-foreground">
              Loading imported records...
            </div>
          ) : summary.totalRecords === 0 ? (
            <div className="rounded-xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
              No health records have been imported between {fromDate ? formatLongDate(fromDate) : 'the start date'} and{' '}
              {toDate ? formatLongDate(toDate) : 'today'}.
            </div>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <SummaryCard
                label="Sleep"
                value={summary.sleepTotalMinutes !== null ? formatDurationShort(summary.sleepTotalMinutes) : 'No records'}
                count={summary.countsByType.sleep}
              />
              <SummaryCard
                label="Steps"
                value={summary.stepsTotal !== null ? summary.stepsTotal.toLocaleString('en-GB') : 'No records'}
                count={summary.countsByType.steps}
              />
              <SummaryCard
                label="Physical activity"
                value={summary.activityTotalMinutes !== null ? `${summary.activityTotalMinutes} min` : 'No records'}
                count={summary.countsByType.activity}
              />
              <SummaryCard
                label="Heart rate (average)"
                value={summary.heartRateAverageBpm !== null ? `${summary.heartRateAverageBpm} bpm` : 'No records'}
                count={summary.countsByType.heart_rate}
              />
            </dl>
          )}
        </section>
      </div>
    </>
  )
}

function SummaryCard({ label, value, count }: { label: string; value: string; count: number }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-serif text-2xl font-medium">{value}</dd>
      <p className="mt-1 text-xs text-muted-foreground">
        {count} {count === 1 ? 'imported record' : 'imported records'}
      </p>
    </div>
  )
}
