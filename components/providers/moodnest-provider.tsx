'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { toast } from 'sonner'
import { toDateKey, toDateKeyInTimezone } from '@/lib/dates'
import { DEFAULT_TAGS } from '@/lib/moods'
import { DEMO_DEVICE_NAME, DEMO_METRICS, buildSeedEntries } from '@/lib/seed-data'
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import {
  createMoodEntry,
  deleteAllMoodEntries,
  deleteMoodEntry,
  ensureProfile,
  fetchMoodEntries,
  updateMoodEntry,
  updateProfile,
  upsertDailyCheckin,
} from '@/lib/supabase/journal-service'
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

const ONBOARDING_STORAGE_KEY = 'moodify:onboarding-completed'
const WEEKLY_REFLECTION_DISMISSED_KEY = 'moodify:weekly-reflection-dismissed'
const DAILY_POPUP_SKIP_PREFIX = 'moodify:daily-popup-skipped:'

export interface AuthUserInfo {
  id: string
  email: string
  displayName: string
  timezone: string
}

function dailyPopupSkipKey(userId: string, dateKey: string): string {
  return `${DAILY_POPUP_SKIP_PREFIX}${userId}:${dateKey}`
}

function readSessionFlag(key: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.sessionStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function writeSessionFlag(key: string, value: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (value) {
      window.sessionStorage.setItem(key, 'true')
    } else {
      window.sessionStorage.removeItem(key)
    }
  } catch {
    // Ignore storage restrictions
  }
}

function clearAllDailyPopupSkips(): void {
  if (typeof window === 'undefined') return
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = window.sessionStorage.key(i)
      if (k?.startsWith(DAILY_POPUP_SKIP_PREFIX)) {
        window.sessionStorage.removeItem(k)
      }
    }
  } catch {
    // Ignore storage restrictions
  }
}

function readStoredFlag(key: string): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

function writeStoredFlag(key: string, value: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (value) {
      window.localStorage.setItem(key, 'true')
    } else {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface MoodNestContextValue {
  ready: boolean
  isSupabaseMode: boolean
  authUser: AuthUserInfo | null
  aiAnalysisEnabled: boolean
  setAiAnalysisEnabled: (enabled: boolean) => Promise<void>
  signOut: () => Promise<void>
  todayKey: string
  entries: JournalEntry[]
  todayCheckin: JournalEntry | undefined
  dailyPopupSkipped: boolean
  skipDailyPopup: () => void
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
  onboardingCompleted: boolean
  completeOnboarding: () => void
  reopenOnboarding: () => void
  weeklyReflectionDismissed: boolean
  dismissWeeklyReflection: () => void
  revisitWeeklyReflection: () => void
}

const MoodNestContext = createContext<MoodNestContextValue | null>(null)

function sortEntries(list: JournalEntry[]): JournalEntry[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    return a.updatedAt < b.updatedAt ? 1 : -1
  })
}

export function MoodNestProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const supabaseMode = isSupabaseConfigured()
  const [ready, setReady] = useState(false)
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null)
  const [aiAnalysisEnabled, setAiAnalysisEnabledState] = useState(false)
  const [todayKey, setTodayKey] = useState('')
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [reminders, setReminders] = useState<ReminderSettings>(INITIAL_REMINDERS)
  const [device, setDevice] = useState<DeviceState>(INITIAL_DEVICE)
  const [savedTags, setSavedTags] = useState<string[]>([])
  const [onboardingCompleted, setOnboardingCompleted] = useState(true)
  const [weeklyReflectionDismissed, setWeeklyReflectionDismissed] = useState(false)
  const [dailyPopupSkipped, setDailyPopupSkipped] = useState(false)

  const hydrateUserSession = useCallback(async (user: User) => {
    const supabase = createClient()
    if (!supabase) return
    const profile = await ensureProfile(supabase, user)
    const tz = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const key = toDateKeyInTimezone(new Date(), tz)
    const remoteEntries = await fetchMoodEntries(supabase, user.id)

    setAuthUser({
      id: user.id,
      email: user.email ?? '',
      displayName: profile?.display_name || (typeof user.user_metadata?.display_name === 'string' ? user.user_metadata.display_name : ''),
      timezone: tz,
    })
    setAiAnalysisEnabledState(profile?.ai_analysis_enabled ?? false)
    setTodayKey(key)
    setEntries(sortEntries(remoteEntries))
    setOnboardingCompleted(profile ? profile.onboarding_completed : readStoredFlag(ONBOARDING_STORAGE_KEY))
    setWeeklyReflectionDismissed(readStoredFlag(WEEKLY_REFLECTION_DISMISSED_KEY))
    setDailyPopupSkipped(readSessionFlag(dailyPopupSkipKey(user.id, key)))
  }, [])

  // Seeded after mount so dates follow the visitor's local clock (or configured profile timezone).
  useEffect(() => {
    if (!supabaseMode) {
      const key = toDateKey(new Date())
      const timer = setTimeout(() => {
        setTodayKey(key)
        setEntries(sortEntries(buildSeedEntries(key)))
        setOnboardingCompleted(readStoredFlag(ONBOARDING_STORAGE_KEY))
        setWeeklyReflectionDismissed(readStoredFlag(WEEKLY_REFLECTION_DISMISSED_KEY))
        setDailyPopupSkipped(readSessionFlag(dailyPopupSkipKey('guest', key)))
        setReady(true)
      }, 350)
      return () => clearTimeout(timer)
    }

    setTodayKey(toDateKey(new Date()))
    const supabase = createClient()
    if (!supabase) {
      setReady(true)
      return
    }

    let active = true

    async function initAuth() {
      try {
        const {
          data: { user },
          error,
        } = await supabase!.auth.getUser()
        if (!active) return
        if (error || !user) {
          setAuthUser(null)
          setAiAnalysisEnabledState(false)
          setEntries([])
          setTodayKey(toDateKey(new Date()))
          setOnboardingCompleted(true)
          setReady(true)
          return
        }
        await hydrateUserSession(user)
      } catch {
        if (active) {
          setAuthUser(null)
          setAiAnalysisEnabledState(false)
          setEntries([])
          setSavedTags([])
          setTodayKey(toDateKey(new Date()))
          setReady(true)
        }
      } finally {
        if (active) setReady(true)
      }
    }

    initAuth()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event: AuthChangeEvent, session: Session | null) => {
      if (!active) return
      if (event === 'SIGNED_OUT' || !session?.user) {
        setAuthUser(null)
        setAiAnalysisEnabledState(false)
        setEntries([])
        setTodayKey(toDateKey(new Date()))
        setSavedTags([])
        setDailyPopupSkipped(false)
        setReady(true)
        return
      }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        try {
          await hydrateUserSession(session.user)
        } catch {
          setAuthUser({
            id: session.user.id,
            email: session.user.email ?? '',
            displayName:
              typeof session.user.user_metadata?.display_name === 'string'
                ? session.user.user_metadata.display_name
                : '',
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          })
          setEntries([])
          setTodayKey(toDateKey(new Date()))
        } finally {
          if (active) setReady(true)
        }
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [supabaseMode, hydrateUserSession, router])

  const signOut = useCallback(async () => {
    clearAllDailyPopupSkips()
    setDailyPopupSkipped(false)
    const supabase = createClient()
    if (supabase) {
      const { error } = await supabase.auth.signOut()
      if (error) {
        toast.error('Could not sign out', { description: error.message })
        return
      }
    }
    setAuthUser(null)
    setAiAnalysisEnabledState(false)
    setEntries([])
    setSavedTags([])
    toast.success('Signed out')
    router.replace('/login')
    router.refresh()
  }, [router])

  const skipDailyPopup = useCallback(() => {
    setDailyPopupSkipped(true)
    if (todayKey) {
      writeSessionFlag(dailyPopupSkipKey(authUser?.id ?? 'guest', todayKey), true)
    }
  }, [authUser?.id, todayKey])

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

  // One check-in per day. Both the Today page, the daily popup, and the Journal save through here,
  // so an entry for a date is always the same record everywhere.
  const saveCheckinForDate = useCallback(
    async (date: string, input: NewEntryInput) => {
      if (supabaseMode && authUser) {
        const supabase = createClient()
        if (!supabase) throw new Error('Supabase client unavailable')
        const saved = await upsertDailyCheckin(supabase, authUser.id, date, input)
        setEntries((prev) => sortEntries([saved, ...prev.filter((e) => e.id !== saved.id)]))
        return saved
      }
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
    [supabaseMode, authUser, entries],
  )

  const saveCheckin = useCallback((input: NewEntryInput) => saveCheckinForDate(todayKey, input), [saveCheckinForDate, todayKey])

  const createEntry = useCallback(
    async (date: string, input: NewEntryInput) => {
      if (supabaseMode && authUser) {
        const supabase = createClient()
        if (!supabase) throw new Error('Supabase client unavailable')
        const saved = await createMoodEntry(supabase, authUser.id, date, input, 'checkin')
        setEntries((prev) => sortEntries([saved, ...prev]))
        return saved
      }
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
    [supabaseMode, authUser, entries],
  )

  const addDeviceEntry = useCallback(
    async (input: NewEntryInput) => {
      if (supabaseMode && authUser) {
        const supabase = createClient()
        if (!supabase) throw new Error('Supabase client unavailable')
        const saved = await createMoodEntry(supabase, authUser.id, todayKey, input, 'device')
        setEntries((prev) => sortEntries([saved, ...prev]))
        return saved
      }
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
    [supabaseMode, authUser, todayKey],
  )

  const updateEntry = useCallback(
    async (id: string, input: UpdateEntryInput) => {
      const current = entries.find((e) => e.id === id)
      if (!current) throw new Error('Entry not found')
      const nextDate = input.date ?? current.date
      if (
        current.source === 'checkin' &&
        entries.some((e) => e.id !== id && e.source === 'checkin' && e.date === nextDate)
      ) {
        throw new Error('An entry already exists for this date')
      }
      if (supabaseMode && authUser) {
        const supabase = createClient()
        if (!supabase) throw new Error('Supabase client unavailable')
        const saved = await updateMoodEntry(supabase, authUser.id, id, nextDate, {
          mood: input.mood,
          tags: input.tags,
          note: input.note,
          title: input.title,
          emotions: input.emotions,
          activities: input.activities,
          aiAnalysis: input.aiAnalysis,
        })
        setEntries((prev) => sortEntries(prev.map((e) => (e.id === id ? saved : e))))
        return saved
      }
      await wait(350)
      const saved: JournalEntry = {
        ...current,
        date: nextDate,
        mood: input.mood,
        tags: input.tags,
        note: input.note,
        title: input.title,
        emotions: input.emotions,
        activities: input.activities,
        aiAnalysis: input.aiAnalysis,
        updatedAt: new Date().toISOString(),
        // Once the person edits a demo entry it is theirs.
        sample: false,
      }
      setEntries((prev) => sortEntries(prev.map((e) => (e.id === id ? saved : e))))
      return saved
    },
    [supabaseMode, authUser, entries],
  )

  const deleteEntry = useCallback(
    (id: string) => {
      setEntries((prev) => prev.filter((e) => e.id !== id))
      if (supabaseMode && authUser) {
        const supabase = createClient()
        if (supabase) {
          void deleteMoodEntry(supabase, authUser.id, id).catch(() => {
            toast.error('Could not delete entry from server')
          })
        }
      }
    },
    [supabaseMode, authUser],
  )

  const deleteAllEntries = useCallback(() => {
    setEntries([])
    if (supabaseMode && authUser) {
      const supabase = createClient()
      if (supabase) {
        void deleteAllMoodEntries(supabase, authUser.id).catch(() => {
          toast.error('Could not delete entries from server')
        })
      }
    }
  }, [supabaseMode, authUser])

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

  const completeOnboarding = useCallback(() => {
    setOnboardingCompleted(true)
    writeStoredFlag(ONBOARDING_STORAGE_KEY, true)
    if (supabaseMode && authUser) {
      const supabase = createClient()
      if (supabase) {
        void updateProfile(supabase, authUser.id, { onboarding_completed: true }).catch(() => {})
      }
    }
  }, [supabaseMode, authUser])

  const reopenOnboarding = useCallback(() => {
    setOnboardingCompleted(false)
    writeStoredFlag(ONBOARDING_STORAGE_KEY, false)
    if (supabaseMode && authUser) {
      const supabase = createClient()
      if (supabase) {
        void updateProfile(supabase, authUser.id, { onboarding_completed: false }).catch(() => {})
      }
    }
  }, [supabaseMode, authUser])

  const dismissWeeklyReflection = useCallback(() => {
    setWeeklyReflectionDismissed(true)
    writeStoredFlag(WEEKLY_REFLECTION_DISMISSED_KEY, true)
  }, [])

  const revisitWeeklyReflection = useCallback(() => {
    setWeeklyReflectionDismissed(false)
    writeStoredFlag(WEEKLY_REFLECTION_DISMISSED_KEY, false)
  }, [])

  const setAiAnalysisEnabled = useCallback(
    async (enabled: boolean) => {
      if (!supabaseMode || !authUser) {
        throw new Error('Sign in to manage AI privacy settings.')
      }
      const supabase = createClient()
      if (!supabase) {
        throw new Error('Supabase client unavailable')
      }
      await updateProfile(supabase, authUser.id, { ai_analysis_enabled: enabled })
      setAiAnalysisEnabledState(enabled)
    },
    [supabaseMode, authUser],
  )

  const value = useMemo<MoodNestContextValue>(
    () => ({
      ready,
      isSupabaseMode: supabaseMode,
      authUser,
      aiAnalysisEnabled,
      setAiAnalysisEnabled,
      signOut,
      todayKey,
      entries,
      todayCheckin,
      dailyPopupSkipped,
      skipDailyPopup,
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
      onboardingCompleted,
      completeOnboarding,
      reopenOnboarding,
      weeklyReflectionDismissed,
      dismissWeeklyReflection,
      revisitWeeklyReflection,
    }),
    [
      ready,
      supabaseMode,
      authUser,
      aiAnalysisEnabled,
      setAiAnalysisEnabled,
      signOut,
      todayKey,
      entries,
      todayCheckin,
      dailyPopupSkipped,
      skipDailyPopup,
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
      onboardingCompleted,
      completeOnboarding,
      reopenOnboarding,
      weeklyReflectionDismissed,
      dismissWeeklyReflection,
      revisitWeeklyReflection,
    ],
  )

  return <MoodNestContext.Provider value={value}>{children}</MoodNestContext.Provider>
}

export function useMoodNest(): MoodNestContextValue {
  const ctx = useContext(MoodNestContext)
  if (!ctx) throw new Error('useMoodNest must be used inside MoodNestProvider')
  return ctx
}
