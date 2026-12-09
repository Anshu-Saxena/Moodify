'use client'

import { useMemo } from 'react'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { MOODS, getMood } from '@/lib/moods'
import { computeWeekStats, type WeekStats } from '@/lib/stats'

const MIN_ENTRIES_FOR_SUMMARY = 3

function buildObservation(stats: WeekStats): string {
  const total = stats.entries.length
  const lower = stats.distribution[1] + stats.distribution[2]
  const steady = stats.distribution[3]
  const brighter = stats.distribution[4] + stats.distribution[5]

  let balance = 'a mix of lower, steady, and brighter moods'
  if (brighter > lower && brighter >= steady) {
    balance = `mostly brighter moods (${brighter} of ${total} entries)`
  } else if (lower > brighter && lower >= steady) {
    balance = `more lower-mood moments (${lower} of ${total} entries)`
  } else if (steady >= brighter && steady >= lower) {
    balance = `mostly steady days (${steady} of ${total} entries)`
  }

  const parts = [
    `Over the last 7 days, you completed check-ins on ${stats.checkInDays} of 7 days (${total} ${total === 1 ? 'entry' : 'entries'}), with ${balance}.`,
  ]

  const topTags = stats.tagCounts.slice(0, 3).map((item) => item.tag)
  if (topTags.length > 0) {
    parts.push(`Your most frequently used tags were ${topTags.join(', ')}.`)
  }

  if (stats.lowerMoodTags.length > 0) {
    parts.push(
      `On lower-mood entries, ${stats.lowerMoodTags.slice(0, 2).join(' and ')} appeared most often—an observation from your notes, not proof of a cause.`,
    )
  }

  return parts.join(' ')
}

function pickReflectionQuestion(stats: WeekStats): string {
  if (stats.lowerMoodDays >= 3) {
    return 'Looking back at this week, what helped you get through the heavier moments?'
  }
  if (stats.tagCounts.length > 0) {
    return `You tagged "${stats.tagCounts[0].tag}" most this week—what felt most meaningful about those moments?`
  }
  if (stats.entries.length >= MIN_ENTRIES_FOR_SUMMARY) {
    return 'What is one small moment from this week you want to remember?'
  }
  return 'What would make checking in feel easiest for you this week?'
}

export function WeeklyReflection() {
  const { entries, todayKey, weeklyReflectionDismissed, dismissWeeklyReflection, revisitWeeklyReflection } =
    useMoodNest()

  const stats = useMemo(() => computeWeekStats(entries, todayKey, 7), [entries, todayKey])

  if (weeklyReflectionDismissed) {
    return (
      <section
        aria-label="Weekly reflection"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-card px-5 py-3.5 text-sm"
      >
        <p className="text-muted-foreground">Weekly reflection summary is dismissed.</p>
        <Button type="button" variant="outline" size="sm" onClick={revisitWeeklyReflection}>
          Revisit summary
        </Button>
      </section>
    )
  }

  const totalEntries = stats.entries.length
  const hasSufficientEntries = totalEntries >= MIN_ENTRIES_FOR_SUMMARY
  const topTags = stats.tagCounts.slice(0, 3)

  const mostCommonMood =
    totalEntries > 0
      ? MOODS.reduce((best, mood) => (stats.distribution[mood.value] > stats.distribution[best.value] ? mood : best))
      : null
  const mostCommonOption = mostCommonMood ? getMood(mostCommonMood.value) : null

  return (
    <section aria-labelledby="weekly-reflection-heading" className="space-y-5 rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="weekly-reflection-heading" className="font-serif text-xl font-medium sm:text-2xl">
            Weekly reflection
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Observational summary from your saved entries over the last 7 days.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={dismissWeeklyReflection}>
          Dismiss
        </Button>
      </div>

      <dl className="grid gap-4 border-y py-4 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted-foreground">Completed check-ins</dt>
          <dd className="mt-1 font-medium">
            {stats.checkInDays} of 7 days{' '}
            <span className="text-sm font-normal text-muted-foreground">
              ({totalEntries} {totalEntries === 1 ? 'entry' : 'entries'})
            </span>
          </dd>
        </div>

        <div>
          <dt className="text-sm text-muted-foreground">Recorded mood pattern</dt>
          <dd className="mt-1 font-medium">
            {mostCommonOption && stats.average !== null ? (
              <>
                <span aria-hidden>{mostCommonOption.emoji}</span> {mostCommonOption.label}{' '}
                <span className="text-sm font-normal text-muted-foreground">({stats.average.toFixed(1)}/5 avg)</span>
              </>
            ) : (
              'No entries yet'
            )}
          </dd>
        </div>

        <div>
          <dt className="text-sm text-muted-foreground">Commonly used tags</dt>
          <dd className="mt-1 font-medium">
            {topTags.length > 0 ? topTags.map((item) => `${item.tag} (${item.count})`).join(', ') : 'None yet'}
          </dd>
        </div>
      </dl>

      {hasSufficientEntries ? (
        <div className="space-y-3 text-sm leading-relaxed sm:text-base">
          <p>{buildObservation(stats)}</p>
          {stats.lowerMoodDays >= 3 && (
            <p className="text-muted-foreground">
              There have been several lower days this week. If things feel heavy, reaching out to someone you trust or a
              health professional can help. MOODIFY is a journal, not a medical service.
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm leading-relaxed text-muted-foreground">
          You have {totalEntries} {totalEntries === 1 ? 'entry' : 'entries'} in the last 7 days. Save at least{' '}
          {MIN_ENTRIES_FOR_SUMMARY} check-ins this week to see a simple observational summary.
        </p>
      )}

      <div className="rounded-lg bg-secondary/50 px-4 py-3">
        <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Reflection question</p>
        <p className="mt-1 font-serif text-lg leading-snug text-foreground">{pickReflectionQuestion(stats)}</p>
      </div>
    </section>
  )
}
