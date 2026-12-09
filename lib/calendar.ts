import { toDateKey } from './dates'
import type { JournalEntry, MoodValue } from './types'

/** Month keys look like YYYY-MM */
export function monthKeyOf(dateKey: string): string {
  return dateKey.slice(0, 7)
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  return toDateKey(new Date(y, m - 1 + delta, 1)).slice(0, 7)
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

export function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number)
  return new Date(y, m, 0).getDate()
}

/** Weeks start on Monday. Days outside the month are null. */
export function buildMonthWeeks(monthKey: string): (string | null)[][] {
  const [y, m] = monthKey.split('-').map(Number)
  const leading = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const cells: (string | null)[] = [
    ...Array<null>(leading).fill(null),
    ...Array.from({ length: daysInMonth(monthKey) }, (_, i) => `${monthKey}-${String(i + 1).padStart(2, '0')}`),
  ]
  while (cells.length % 7 !== 0) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7))
}

export interface CalendarDay {
  key: string
  entries: JournalEntry[]
  /** Average of the day's entries, rounded to a mood value */
  mood: MoodValue | null
}

export interface MonthSummary {
  days: Record<string, CalendarDay>
  checkInDays: number
  totalDays: number
  entryCount: number
  average: number | null
  distribution: Record<MoodValue, number>
}

export function summariseMonth(entries: JournalEntry[], monthKey: string): MonthSummary {
  const days: Record<string, CalendarDay> = {}
  const distribution: Record<MoodValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let sum = 0
  let entryCount = 0

  for (const entry of entries) {
    if (monthKeyOf(entry.date) !== monthKey) continue
    const day = (days[entry.date] ??= { key: entry.date, entries: [], mood: null })
    day.entries.push(entry)
    distribution[entry.mood] += 1
    sum += entry.mood
    entryCount += 1
  }

  for (const day of Object.values(days)) {
    const mean = day.entries.reduce((total, e) => total + e.mood, 0) / day.entries.length
    day.mood = Math.min(5, Math.max(1, Math.round(mean))) as MoodValue
  }

  return {
    days,
    checkInDays: Object.keys(days).length,
    totalDays: daysInMonth(monthKey),
    entryCount,
    average: entryCount ? sum / entryCount : null,
    distribution,
  }
}
