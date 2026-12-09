import Link from 'next/link'
import { MoodBadge } from '@/components/mood/mood-badge'
import { Button } from '@/components/ui/button'
import type { CalendarDay } from '@/lib/calendar'
import { formatLongDate, formatTime } from '@/lib/dates'

interface DayPanelProps {
  dayKey: string | null
  day: CalendarDay | undefined
  isToday: boolean
  onAddPast: (key: string) => void
}

export function DayPanel({ dayKey, day, isToday, onAddPast }: DayPanelProps) {
  return (
    <section aria-live="polite" aria-labelledby="day-panel-heading" className="rounded-xl border bg-card p-5">
      <h2 id="day-panel-heading" className="font-serif text-xl font-medium">
        {dayKey ? (isToday ? 'Today' : formatLongDate(dayKey)) : 'Pick a day'}
      </h2>

      {!dayKey && (
        <p className="mt-2 text-sm text-muted-foreground">Select any day in the calendar to see what you recorded.</p>
      )}

      {dayKey && (!day || day.entries.length === 0) && (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            {isToday ? 'No check-in yet today.' : 'Nothing was recorded for this day.'}
          </p>
          {isToday ? (
            <Button render={<Link href="/" />} nativeButton={false} variant="outline" size="sm" className="mt-4">
              Check in now
            </Button>
          ) : (
            <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => onAddPast(dayKey)}>
              Add a check-in for this day
            </Button>
          )}
        </>
      )}

      {day && day.entries.length > 0 && (
        <ul className="mt-4 space-y-5">
          {day.entries.map((entry) => (
            <li key={entry.id} className="space-y-2 border-t pt-4 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <MoodBadge value={entry.mood} />
                <span className="text-xs text-muted-foreground">
                  {entry.source === 'device' ? 'Device-assisted' : 'Check-in'} at {formatTime(entry.updatedAt)}
                </span>
              </div>
              {entry.note && <p className="line-clamp-4 text-sm leading-relaxed">{entry.note}</p>}
              {entry.tags.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {entry.tags.map((tag) => (
                    <li key={tag} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
                      {tag}
                    </li>
                  ))}
                </ul>
              )}
              <Link
                href={`/journal?entry=${entry.id}`}
                className="inline-block rounded-sm text-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Open in Journal
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
