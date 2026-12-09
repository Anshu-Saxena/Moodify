'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { PastCheckinDialog } from '@/components/today/past-checkin-dialog'
import { Button } from '@/components/ui/button'
import { formatMonthLabel, monthKeyOf, shiftMonth, summariseMonth } from '@/lib/calendar'
import { MOODS, nearestMood } from '@/lib/moods'
import { DayPanel } from './day-panel'
import { MonthGrid } from './month-grid'

export function CalendarView() {
  const { ready, entries, todayKey } = useMoodNest()
  const [viewMonth, setViewMonth] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [backfillDate, setBackfillDate] = useState<string | null>(null)

  const hasTodayKey = /^\d{4}-\d{2}-\d{2}$/.test(todayKey)
  const currentMonth = hasTodayKey ? monthKeyOf(todayKey) : ''
  const monthKey = viewMonth ?? currentMonth
  const summary = useMemo(
    () => (ready && hasTodayKey ? summariseMonth(entries, monthKey) : null),
    [ready, hasTodayKey, entries, monthKey],
  )

  if (!ready || !hasTodayKey || !summary) return <PageSkeleton label="Loading your calendar" />

  const isCurrentMonth = monthKey === currentMonth
  const selectedKey = pickedKey && monthKeyOf(pickedKey) === monthKey ? pickedKey : isCurrentMonth ? todayKey : null
  const monthLabel = formatMonthLabel(monthKey)

  const goTo = (next: string) => {
    setViewMonth(next === currentMonth ? null : next)
    setPickedKey(null)
  }

  return (
    <>
      <PageHeader
        title="Calendar"
        description="See how each month felt at a glance. Select a day to read what you recorded."
        actions={
          <>
            {!isCurrentMonth && (
              <Button type="button" variant="outline" onClick={() => goTo(currentMonth)}>
                This month
              </Button>
            )}
            <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-1">
              <Button type="button" variant="ghost" size="icon" aria-label="Previous month" onClick={() => goTo(shiftMonth(monthKey, -1))}>
                <ChevronLeft aria-hidden />
              </Button>
              <span aria-live="polite" className="min-w-36 px-1 text-center text-sm font-medium">
                {monthLabel}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Next month"
                disabled={isCurrentMonth}
                onClick={() => goTo(shiftMonth(monthKey, 1))}
              >
                <ChevronRight aria-hidden />
              </Button>
            </div>
          </>
        }
      />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <section aria-label={`${monthLabel} mood calendar`}>
            <MonthGrid
              monthKey={monthKey}
              summary={summary}
              todayKey={todayKey}
              selectedKey={selectedKey}
              onSelect={setPickedKey}
            />
          </section>

          <ul aria-label="Mood legend" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {MOODS.map((mood) => (
              <li key={mood.value} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="flex size-6 items-center justify-center rounded-sm border text-sm leading-none"
                  style={{ backgroundColor: `color-mix(in oklab, ${mood.color} 55%, var(--card))` }}
                >
                  {mood.emoji}
                </span>
                <span>
                  {mood.value} {mood.label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-6">
          <DayPanel
            dayKey={selectedKey}
            day={selectedKey ? summary.days[selectedKey] : undefined}
            isToday={selectedKey === todayKey}
            onAddPast={setBackfillDate}
          />

          <dl className="space-y-3 rounded-xl border bg-card p-5 text-sm">
            <h2 className="font-serif text-xl font-medium">{monthLabel}</h2>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Days checked in</dt>
              <dd className="font-medium">
                {summary.checkInDays} of {isCurrentMonth ? Number(todayKey.slice(8)) : summary.totalDays}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Average recorded mood</dt>
              <dd className="font-medium">
                {summary.average === null
                  ? 'No entries'
                  : `${summary.average.toFixed(1)} (${nearestMood(summary.average).label})`}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">Entries</dt>
              <dd className="font-medium">{summary.entryCount}</dd>
            </div>
          </dl>
        </div>
      </div>

      <PastCheckinDialog date={backfillDate} onClose={() => setBackfillDate(null)} />
    </>
  )
}
