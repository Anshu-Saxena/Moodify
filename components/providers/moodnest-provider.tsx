'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { toDateKey } from '@/lib/dates'
import { DEFAULT_TAGS } from '@/lib/moods'
import { DEMO_DEVICE_NAME, DEMO_METRICS, buildSeedEntries } from '@/lib/seed-data'
import type {
  DeviceState,
  JournalEntry,
  MetricKey,
  NewEntryInput,
  ReminderSettings,
  UpdateEntryInput,
} from '@/lib/types'

/*
 * Frontend-only data layer. Every function below is the seam where a Supabase
 * query or API route will replace the in-memory state later. Async functions
 * already return promises so callers handle loading and error states now.
 */

const INITIAL_DEVICE: DeviceState = {
  status: 'disconnected',
  name: DEMO_DEVICE_NAME,
  lastSyncedAt: null,
  metrics: null,
  permissions: { sleep: true, steps: true, activity: true, heartRate: true },
}

const INITIAL_REMINDERS: ReminderSettings = { enabled: true, time: '20:30' }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface MoodNestContextValue {
  ready: boolean
  todayKey: string
  entries: JournalEntry[]
  todayCheckin: JournalEntry | undefined
  /** Tags the person created themselves, kept so they stay available after an entry is removed */
  customTags: string[]
  addCustomTag: (tag: string) => void
  hasSampleEntries: boolean
  saveCheckin: (input: NewEntryInput) => Promise<JournalEntry>
  saveCheckinForDate: (date: string, input: NewEntryInput) => Promise<JournalEntry>
  /** Creates a manual entry; rejects if that day already has a check-in */
  createEntry: (date: string, input: NewEntryInput) => Promise<JournalEntry>
  addDeviceEntry: (input: NewEntryInput) => Promise<JournalEntry>
  updateEntry: (id: string, input: UpdateEntryInput) => Promise<JournalEntry>
  deleteEntry: (id: string) => void
  deleteAllEntries: () => void
  loadSampleEntries: () => void
  clearSampleEntries: () => void
  resetDemo: () => void
  reminders: ReminderSettings
  saveReminders: (next: ReminderSettings) => Promise<void>
  device: DeviceState
  loadDemoDevice: () => void
  syncDevice: () => Promise<void>
  disconnectDevice: () => void
  setPermission: (key: MetricKey, allowed: boolean) => void
  resetEverything: () => void
}

const MoodNestContext = createContext<MoodNestContextValue | null>(null)

function sortEntries(list: JournalEntry[]): JournalEntry[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return a.updatedAt < b.updatedAt ? 1 : -1
  })
}

export function MoodNestProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false)
  const [todayKey, setTodayKey] = useState('')
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [reminders, setReminders] = useState<ReminderSettings>(INITIAL_REMINDERS)
  const [device, setDevice] = useState<DeviceState>(INITIAL_DEVICE)
  const [savedTags, setSavedTags] = useState<string[]>([])

  // Seeded after mount so dates follow the visitor's local clock, not the server's.
  useEffect(() => {
    const key = toDateKey(new Date())
    const timer = setTimeout(() => {
      setTodayKey(key)
      setEntries(sortEntries(buildSeedEntries(key)))
      setReady(true)
    }, 350)
    return () => clearTimeout(timer)
  }, [])

  const todayCheckin = useMemo(
    () => entries.find((e) => e.date === todayKey && e.source === 'checkin'),
    [entries, todayKey],
  )

  const addCustomTag = useCallback((tag: string) => {
    setSavedTags((prev) => (prev.some((t) => t.toLowerCase() === tag.toLowerCase()) ? prev : [...prev, tag]))
  }, [])

  const customTags = useMemo(() => {
    const builtIn = new Set<string>(DEFAULT_TAGS)
    const fromEntries: string[] = []
    for (const entry of entries) {
      for (const tag of entry.tags) {
        if (!builtIn.has(tag)) fromEntries.push(tag)
      }
    }
    return [...new Set([...savedTags, ...fromEntries])].sort((a, b) => a.localeCompare(b))
  }, [entries, savedTags])

  const hasSampleEntries = useMemo(() => entries.some((e) => e.sample), [entries])

  // One check-in per day. Both the Today page and the Journal save through here,
  // so an entry for a date is always the same record in both places.
  const saveCheckinForDate = useCallback(
    async (date: string, input: NewEntryInput) => {
      await wait(450)
      const now = new Date().toISOString()
      const existing = entries.find((e) => e.date === date && e.source === 'checkin')
      const saved: JournalEntry = {
        ...existing,
        id: existing?.id ?? `entry-${Date.now()}`,
        date,
        source: 'checkin',
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        sample: false,
        ...input,
      }
      setEntries((prev) => sortEntries([saved, ...prev.filter((e) => e.id !== saved.id)]))
      return saved
    },
    [entries],
  )

  const saveCheckin = useCallback((input: NewEntryInput) => saveCheckinForDate(todayKey, input), [saveCheckinForDate, todayKey])

  const createEntry = useCallback(
    async (date: string, input: NewEntryInput) => {
      await wait(350)
      if (entries.some((e) => e.date === date && e.source === 'checkin')) {
        throw new Error('An entry already exists for this date')
      }
      const now = new Date().toISOString()
      const saved: JournalEntry = {
        id: `entry-${Date.now()}`,
        date,
        source: 'checkin',
        createdAt: now,
        updatedAt: now,
        ...input,
      }
      setEntries((prev) => sortEntries([saved, ...prev]))
      return saved
    },
    [entries],
  )

  const addDeviceEntry = useCallback(
    async (input: NewEntryInput) => {
      await wait(450)
      const now = new Date().toISOString()
      const saved: JournalEntry = {
        id: `entry-${Date.now()}`,
        date: todayKey,
        source: 'device',
        createdAt: now,
        updatedAt: now,
        ...input,
      }
      setEntries((prev) => sortEntries([saved, ...prev]))
      return saved
    },
    [todayKey],
  )

  const updateEntry = useCallback(
    async (id: string, input: UpdateEntryInput) => {
      await wait(350)
      const current = entries.find((e) => e.id === id)
      if (!current) throw new Error('Entry not found')
      const nextDate = input.date ?? current.date
      if (
        current.source === 'checkin' &&
        entries.some((e) => e.id !== id && e.source === 'checkin' && e.date === nextDate)
      ) {
        throw new Error('An entry already exists for this date')
      }
      const saved: JournalEntry = {
        ...current,
        date: nextDate,
        mood: input.mood,
        tags: input.tags,
        note: input.note,
        updatedAt: new Date().toISOString(),
        // Once the person edits a demo entry it is theirs.
        sample: false,
      }
      setEntries((prev) => sortEntries(prev.map((e) => (e.id === id ? saved : e))))
      return saved
    },
    [entries],
  )

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id))
  }, [])

  const deleteAllEntries = useCallback(() => setEntries([]), [])

  const loadSampleEntries = useCallback(() => {
    setEntries((prev) => {
      const taken = new Set(prev.filter((e) => e.source === 'checkin').map((e) => e.date))
      const samples = buildSeedEntries(todayKey).filter((e) => !taken.has(e.date) && !prev.some((p) => p.id === e.id))
      return sortEntries([...prev, ...samples])
    })
  }, [todayKey])

  const clearSampleEntries = useCallback(() => {
    setEntries((prev) => prev.filter((e) => !e.sample))
  }, [])

  const resetDemo = useCallback(() => {
    setEntries(sortEntries(buildSeedEntries(todayKey)))
    setSavedTags([])
    setDevice(INITIAL_DEVICE)
    setReminders(INITIAL_REMINDERS)
  }, [todayKey])

  const saveReminders = useCallback(async (next: ReminderSettings) => {
    await wait(300)
    setReminders(next)
  }, [])

  const loadDemoDevice = useCallback(() => {
    setDevice((prev) => ({
      ...prev,
      status: 'demo',
      lastSyncedAt: new Date().toISOString(),
      metrics: DEMO_METRICS,
    }))
  }, [])

  const syncDevice = useCallback(async () => {
    await wait(1200)
    setDevice((prev) =>
      prev.status === 'demo' && prev.metrics
        ? {
            ...prev,
            lastSyncedAt: new Date().toISOString(),
            metrics: {
              ...prev.metrics,
              steps: prev.metrics.steps + 310,
              activeMinutes: prev.metrics.activeMinutes + 4,
            },
          }
        : prev,
    )
  }, [])

  const disconnectDevice = useCallback(() => setDevice(INITIAL_DEVICE), [])

  const setPermission = useCallback((key: MetricKey, allowed: boolean) => {
    setDevice((prev) => ({ ...prev, permissions: { ...prev.permissions, [key]: allowed } }))
  }, [])

  const resetEverything = useCallback(() => {
    setEntries([])
    setDevice(INITIAL_DEVICE)
    setReminders({ enabled: false, time: INITIAL_REMINDERS.time })
  }, [])

  const value = useMemo<MoodNestContextValue>(
    () => ({
      ready,
      todayKey,
      entries,
      todayCheckin,
      customTags,
      addCustomTag,
      hasSampleEntries,
      saveCheckin,
      saveCheckinForDate,
      createEntry,
      addDeviceEntry,
      updateEntry,
      deleteEntry,
      deleteAllEntries,
      loadSampleEntries,
      clearSampleEntries,
      resetDemo,
      reminders,
      saveReminders,
      device,
      loadDemoDevice,
      syncDevice,
      disconnectDevice,
      setPermission,
      resetEverything,
    }),
    [
      ready,
      todayKey,
      entries,
      todayCheckin,
      customTags,
      addCustomTag,
      hasSampleEntries,
      saveCheckin,
      saveCheckinForDate,
      createEntry,
      addDeviceEntry,
      updateEntry,
      deleteEntry,
      deleteAllEntries,
      loadSampleEntries,
      clearSampleEntries,
      resetDemo,
      reminders,
      saveReminders,
      device,
      loadDemoDevice,
      syncDevice,
      disconnectDevice,
      setPermission,
      resetEverything,
    ],
  )

  return <MoodNestContext.Provider value={value}>{children}</MoodNestContext.Provider>
}

export function useMoodNest(): MoodNestContextValue {
  const ctx = useContext(MoodNestContext)
  if (!ctx) throw new Error('useMoodNest must be used inside MoodNestProvider')
  return ctx
}
