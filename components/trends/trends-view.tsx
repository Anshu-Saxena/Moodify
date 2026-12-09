'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ChartNoAxesColumn } from 'lucide-react'
import { MonthlyCalendarSection } from '@/components/calendar/monthly-calendar'
import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { EmptyState } from '@/components/shared/empty-state'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { Button } from '@/components/ui/button'
import { MOODS, nearestMood } from '@/lib/moods'
import { computeWeekStats } from '@/lib/stats'
import { cn } from '@/lib/utils'
import { MoodChart } from './mood-chart'
import { WeeklyReflection } from './weekly-reflection'

const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
]

export function TrendsView() {
  const { ready, entries, todayKey } = useMoodNest()
  const [span, setSpan] = useState(7)
  const stats = useMemo(() => (ready ? computeWeekStats(entries, todayKey, span) : null), [ready, entries, todayKey, span])

  if (!ready || !stats) return <PageSkeleton label="Loading your trends" />

  const maxCount = Math.max(1, ...Object.values(stats.distribution))
  const mostCommon = MOODS.reduce((best, mood) =>
    stats.distribution[mood.value] > stats.distribution[best.value] ? mood : best,
  )
  const rangeLabel = span === 7 ? 'this week' : 'these 30 days'

  return (
    <>
      <PageHeader
        title="Trends"
        description="A look at what you have recorded. These are patterns in your own entries, not a diagnosis."
        actions={
          <div role="group" aria-label="Time range" className="inline-flex rounded-lg border bg-card p-1">
            {RANGES.map((range) => (
              <button
                key={range.days}
                type="button"
                aria-pressed={span === range.days}
                onClick={() => setSpan(range.days)}
                className={cn(
                  'min-h-9 rounded-md px-3.5 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50',
                  span === range.days ? 'bg-secondary font-medium' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {range.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="space-y-12">
        <WeeklyReflection />

        {stats.entries.length === 0 ? (
          <EmptyState
            icon={ChartNoAxesColumn}
            title="Nothing to chart yet"
            description={`You have no check-ins in ${rangeLabel}. Save one and your trend will appear here.`}
            action={
              <Button render={<Link href="/" />} nativeButton={false}>
                Write a check-in
              </Button>
            }
          />
        ) : (
          <>
            <dl className="grid gap-6 border-y py-6 sm:grid-cols-3">
              <Stat label="Days checked in" value={`${stats.checkInDays} of ${span}`} />
              <Stat
                label="Average mood"
                value={stats.average === null ? '-' : stats.average.toFixed(1)}
                hint={stats.average === null ? undefined : nearestMood(stats.average).label}
              />
              <Stat label="Most common mood" value={mostCommon.label} hint={`${stats.distribution[mostCommon.value]} entries`} />
            </dl>

            <section aria-labelledby="chart-heading">
              <h2 id="chart-heading" className="mb-4 text-2xl font-medium">
                Mood by day
              </h2>
              <MoodChart days={stats.days} />
            </section>

            <div className="grid gap-12 lg:grid-cols-2">
              <section aria-labelledby="dist-heading">
                <h2 id="dist-heading" className="mb-4 text-2xl font-medium">
                  How your days were spread
                </h2>
                <ul className="space-y-3">
                  {[...MOODS].reverse().map((mood) => {
                    const count = stats.distribution[mood.value]
                    return (
                      <li key={mood.value} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-3 text-sm">
                        <span>
                          {mood.emoji} {mood.label}
                        </span>
                        <span className="h-3 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <span
                            className="block h-full rounded-full"
                            style={{ width: `${(count / maxCount) * 100}%`, backgroundColor: mood.color }}
                          />
                        </span>
                        <span className="text-right font-medium">
                          {count}
                          <span className="sr-only"> entries</span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>

              <section aria-labelledby="reflect-heading">
                <h2 id="reflect-heading" className="mb-4 text-2xl font-medium">
                  A gentle reflection
                </h2>
                <Reflection stats={stats} rangeLabel={rangeLabel} />
              </section>
            </div>

            {stats.tagCounts.length > 0 && (
              <section aria-labelledby="tags-heading">
                <h2 id="tags-heading" className="mb-4 text-2xl font-medium">
                  Tags you used
                </h2>
                <ul className="flex flex-wrap gap-2">
                  {stats.tagCounts.map(({ tag, count }) => (
                    <li key={tag} className="rounded-full border bg-card px-3.5 py-1.5 text-sm">
                      {tag} <span className="text-muted-foreground">x{count}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        <MonthlyCalendarSection />
      </div>
    </>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-serif text-3xl">
        {value}
        {hint && <span className="ml-2 font-sans text-base text-muted-foreground">{hint}</span>}
      </dd>
    </div>
  )
}

function Reflection({ stats, rangeLabel }: { stats: ReturnType<typeof computeWeekStats>; rangeLabel: string }) {
  const lowerTags = stats.lowerMoodTags.slice(0, 3)
  return (
    <div className="space-y-4 rounded-xl border bg-card p-5 leading-relaxed">
      {lowerTags.length > 0 ? (
        <p>
          On the days you recorded a lower mood {rangeLabel}, you most often tagged{' '}
          <span className="font-medium">{lowerTags.join(', ')}</span>. That is a pattern in what you wrote, not proof of a
          cause.
        </p>
      ) : (
        <p>You did not record any lower moods {rangeLabel}. Your entries lean steady, which is worth noticing.</p>
      )}
      {stats.lowerMoodDays >= 3 && (
        <p className="border-t pt-4 text-muted-foreground">
          There have been several lower days. If this has been weighing on you, talking with someone you trust or a health
          professional can help. MOODIFY is a journal, not a medical service.
        </p>
      )}
    </div>
  )
}
