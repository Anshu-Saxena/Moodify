'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { CalendarDays, Check } from 'lucide-react'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { formatLongDate, formatTime } from '@/lib/dates'
import { getMood, nearestMood } from '@/lib/moods'
import { computeWeekStats, type DayStat } from '@/lib/stats'
import type { MoodValue } from '@/lib/types'
import { cn } from '@/lib/utils'
import { PastCheckinDialog } from './past-checkin-dialog'

function roundedMood(day: DayStat): MoodValue | null {
  return day.average === null ? null : (Math.round(day.average) as MoodValue)
}

function focusTodayForm() {
  const form = document.getElementById('checkin-form')
  form?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  form?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus({ preventScroll: true })
}

export function WeekOverview() {
  const { entries, todayKey } = useMoodNest()
  const stats = useMemo(() => computeWeekStats(entries, todayKey), [entries, todayKey])
  const top = stats.tagCounts.slice(0, 3)

  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [backfillDate, setBackfillDate] = useState<string | null>(null)
  const selected = stats.days.find((d) => d.key === (selectedKey ?? todayKey)) ?? stats.days[stats.days.length - 1]

  return (
    <aside aria-labelledby="week-heading" className="rounded-xl border bg-card p-5">
      <h2 id="week-heading" className="font-serif text-xl font-medium">
        This week
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">The last seven days, ending today. Select a day to look closer.</p>

      <div className="-mx-2 mt-5">
        <ol className="grid grid-cols-7 gap-0.5">
          {stats.days.map((day) => {
            const value = roundedMood(day)
            const mood = value ? getMood(value) : null
            const isToday = day.key === todayKey
            const isSelected = day.key === selected.key
            return (
              <li key={day.key} className="min-w-0">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedKey(day.key)}
                  className={cn(
                    'flex w-full flex-col items-center gap-1 rounded-xl border px-0 pt-2.5 pb-2 transition-colors outline-none',
                    'focus-visible:ring-3 focus-visible:ring-ring/50',
                    isSelected ? 'border-sage bg-secondary' : 'border-transparent hover:border-sage/50 hover:bg-secondary/50',
                  )}
                >
                  <span
                    className={cn(
                      'text-xs font-medium tracking-wider uppercase',
                      isToday ? 'text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {day.label}
                  </span>
                  {mood ? (
                    <span aria-hidden className="flex size-9 items-center justify-center text-2xl leading-none">
                      {mood.emoji}
                    </span>
                  ) : (
                    <span
                      aria-hidden
                      className="flex size-9 items-center justify-center rounded-full border border-dashed border-border text-muted-foreground"
                    >
                      <CalendarDays className="size-4" />
                    </span>
                  )}
                  <span aria-hidden className="text-xs text-muted-foreground">
                    {value ? `${value}/5` : '\u2014'}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-4 items-center justify-center rounded-full',
                      mood ? 'bg-primary text-primary-foreground' : 'border border-border',
                    )}
                  >
                    {mood && <Check className="size-2.5" strokeWidth={3} />}
                  </span>
                  <span className="sr-only">
                    {formatLongDate(day.key)}
                    {isToday ? ' (today)' : ''}: {mood ? `${mood.label}, ${value} out of 5, checked in` : 'no check-in'}
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      <DayDetail
        day={selected}
        isToday={selected.key === todayKey}
        onCheckInToday={focusTodayForm}
        onCheckInPast={() => setBackfillDate(selected.key)}
      />

      <dl className="mt-6 space-y-3 border-t pt-5 text-sm">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">Days checked in</dt>
          <dd className="font-medium">{stats.checkInDays} of 7</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">Average recorded mood</dt>
          <dd className="font-medium">
            {stats.average === null ? 'No entries yet' : `${stats.average.toFixed(1)} (${nearestMood(stats.average).label})`}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-muted-foreground">Common tags</dt>
          <dd className="text-right font-medium">{top.length ? top.map((t) => t.tag).join(', ') : 'None yet'}</dd>
        </div>
      </dl>

      <Link
        href="/trends"
        className="mt-5 inline-block rounded-sm text-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        See your trends
      </Link>

      <PastCheckinDialog date={backfillDate} onClose={() => setBackfillDate(null)} />
    </aside>
  )
}

function DayDetail({
  day,
  isToday,
  onCheckInToday,
  onCheckInPast,
}: {
  day: DayStat
  isToday: boolean
  onCheckInToday: () => void
  onCheckInPast: () => void
}) {
  const heading = isToday ? 'Today' : formatLongDate(day.key)

  return (
    <div aria-live="polite" className="mt-4 rounded-lg bg-secondary/50 p-4">
      <h3 className="font-serif text-lg font-medium">{heading}</h3>

      {day.entries.length === 0 ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">
            {isToday ? 'No check-in yet today.' : 'Nothing was recorded for this day.'}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={isToday ? onCheckInToday : onCheckInPast}
          >
            {isToday ? 'Check in now' : 'Add a check-in for this day'}
          </Button>
        </>
      ) : (
        <ul className="mt-2 space-y-3">
          {day.entries.map((entry) => {
            const mood = getMood(entry.mood)
            return (
              <li key={entry.id} className="flex items-start gap-3">
                <span aria-hidden className="text-2xl leading-none">
                  {mood.emoji}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    {mood.label}
                    <span className="font-normal text-muted-foreground"> ({entry.mood}/5)</span>
                  </p>
                  <p className="text-muted-foreground">
                    {entry.source === 'device' ? 'Device-assisted entry' : 'Your check-in'} at {formatTime(entry.updatedAt)}
                    {entry.note ? ', journal note saved' : ', no note'}
                  </p>
                  <Link
                    href={`/journal?entry=${entry.id}`}
                    className="mt-1 inline-block rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Open in Journal
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
