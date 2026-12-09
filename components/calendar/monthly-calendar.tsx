'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { PastCheckinDialog } from '@/components/today/past-checkin-dialog'
import { Button } from '@/components/ui/button'
import { formatMonthLabel, monthKeyOf, shiftMonth, summariseMonth } from '@/lib/calendar'
import { MOODS } from '@/lib/moods'
import { DayPanel } from './day-panel'
import { MonthGrid } from './month-grid'

export function MonthlyCalendarSection() {
  const { entries, todayKey } = useMoodNest()
  const [viewMonth, setViewMonth] = useState<string | null>(null)
  const [pickedKey, setPickedKey] = useState<string | null>(null)
  const [backfillDate, setBackfillDate] = useState<string | null>(null)

  const currentMonth = monthKeyOf(todayKey)
  const monthKey = viewMonth ?? currentMonth
  const summary = useMemo(() => summariseMonth(entries, monthKey), [entries, monthKey])

  const isCurrentMonth = monthKey === currentMonth
  const selectedKey = pickedKey && monthKeyOf(pickedKey) === monthKey ? pickedKey : isCurrentMonth ? todayKey : null
  const monthLabel = formatMonthLabel(monthKey)

  const goTo = (next: string) => {
    setViewMonth(next === currentMonth ? null : next)
    setPickedKey(null)
  }

  return (
    <section aria-labelledby="trends-calendar-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="trends-calendar-heading" className="text-2xl font-medium">
            Mood calendar
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Recorded moods by date. Select any day to read its entry or add a missing check-in.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCurrentMonth && (
            <Button type="button" variant="outline" size="sm" onClick={() => goTo(currentMonth)}>
              This month
            </Button>
          )}
          <div className="inline-flex items-center gap-1 rounded-lg border bg-card p-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Previous month"
              onClick={() => goTo(shiftMonth(monthKey, -1))}
            >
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
        </div>
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <MonthGrid
            monthKey={monthKey}
            summary={summary}
            todayKey={todayKey}
            selectedKey={selectedKey}
            onSelect={setPickedKey}
          />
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

        <DayPanel
          dayKey={selectedKey}
          day={selectedKey ? summary.days[selectedKey] : undefined}
          isToday={selectedKey === todayKey}
          onAddPast={setBackfillDate}
        />
      </div>

      <PastCheckinDialog date={backfillDate} onClose={() => setBackfillDate(null)} />
    </section>
  )
}
