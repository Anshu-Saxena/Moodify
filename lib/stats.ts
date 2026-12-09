import { formatShortWeekday, lastNDayKeys } from './dates'
import type { JournalEntry, MoodValue } from './types'

export interface DayStat {
  key: string
  label: string
  entries: JournalEntry[]
  /** Average mood of the day's entries, or null when nothing was recorded */
  average: number | null
}

export interface WeekStats {
  days: DayStat[]
  entries: JournalEntry[]
  checkInDays: number
  average: number | null
  distribution: Record<MoodValue, number>
  tagCounts: { tag: string; count: number }[]
  lowerMoodTags: string[]
  lowerMoodDays: number
}

export function computeWeekStats(allEntries: JournalEntry[], todayKey: string, span = 7): WeekStats {
  const keys = lastNDayKeys(todayKey, span)
  const days: DayStat[] = keys.map((key) => {
    const entries = allEntries.filter((entry) => entry.date === key)
    const average = entries.length ? entries.reduce((sum, e) => sum + e.mood, 0) / entries.length : null
    return { key, label: formatShortWeekday(key), entries, average }
  })

  const entries = days.flatMap((day) => day.entries)
  const distribution: Record<MoodValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  const tagMap = new Map<string, number>()
  const lowerTagMap = new Map<string, number>()
  let lowerMoodDays = 0

  for (const day of days) {
    if (day.average !== null && day.average <= 2.5) lowerMoodDays += 1
  }
  for (const entry of entries) {
    distribution[entry.mood] += 1
    for (const tag of entry.tags) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1)
      if (entry.mood <= 2) lowerTagMap.set(tag, (lowerTagMap.get(tag) ?? 0) + 1)
    }
  }

  const sortTags = (map: Map<string, number>) =>
    [...map.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))

  return {
    days,
    entries,
    checkInDays: days.filter((d) => d.entries.length > 0).length,
    average: entries.length ? entries.reduce((sum, e) => sum + e.mood, 0) / entries.length : null,
    distribution,
    tagCounts: sortTags(tagMap),
    lowerMoodTags: sortTags(lowerTagMap).map((t) => t.tag),
    lowerMoodDays,
  }
}
