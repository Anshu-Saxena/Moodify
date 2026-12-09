import { buildMonthWeeks, type MonthSummary } from '@/lib/calendar'
import { formatLongDate } from '@/lib/dates'
import { getMood } from '@/lib/moods'
import { cn } from '@/lib/utils'

const WEEKDAYS = [
  { short: 'Mon', long: 'Monday' },
  { short: 'Tue', long: 'Tuesday' },
  { short: 'Wed', long: 'Wednesday' },
  { short: 'Thu', long: 'Thursday' },
  { short: 'Fri', long: 'Friday' },
  { short: 'Sat', long: 'Saturday' },
  { short: 'Sun', long: 'Sunday' },
]

interface MonthGridProps {
  monthKey: string
  summary: MonthSummary
  todayKey: string
  selectedKey: string | null
  onSelect: (key: string) => void
}

export function MonthGrid({ monthKey, summary, todayKey, selectedKey, onSelect }: MonthGridProps) {
  const weeks = buildMonthWeeks(monthKey)

  return (
    <table className="w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5">
      <thead>
        <tr>
          {WEEKDAYS.map((day) => (
            <th key={day.long} scope="col" className="pb-1 text-xs font-medium tracking-wider text-muted-foreground uppercase">
              <span aria-hidden>{day.short}</span>
              <span className="sr-only">{day.long}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week, index) => (
          <tr key={index}>
            {week.map((key, column) => (
              <td key={key ?? `blank-${index}-${column}`} className="p-0 align-top">
                {key && (
                  <DayCell
                    dayKey={key}
                    summary={summary}
                    isToday={key === todayKey}
                    isFuture={key > todayKey}
                    isSelected={key === selectedKey}
                    onSelect={onSelect}
                  />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface DayCellProps {
  dayKey: string
  summary: MonthSummary
  isToday: boolean
  isFuture: boolean
  isSelected: boolean
  onSelect: (key: string) => void
}

function DayCell({ dayKey, summary, isToday, isFuture, isSelected, onSelect }: DayCellProps) {
  const day = summary.days[dayKey]
  const mood = day?.mood ? getMood(day.mood) : null
  const count = day?.entries.length ?? 0
  const dayNumber = Number(dayKey.slice(8))

  const description = mood
    ? `${mood.label}, ${day.mood} out of 5${count > 1 ? `, ${count} entries averaged` : ''}`
    : isFuture
      ? 'upcoming'
      : 'no check-in'

  return (
    <button
      type="button"
      disabled={isFuture}
      aria-pressed={isSelected}
      onClick={() => onSelect(dayKey)}
      style={mood ? { backgroundColor: `color-mix(in oklab, ${mood.color} 55%, var(--card))` } : undefined}
      className={cn(
        'relative flex aspect-square w-full flex-col items-start justify-between rounded-lg border p-1.5 text-left outline-none transition-colors sm:p-2',
        'focus-visible:ring-3 focus-visible:ring-ring/50',
        !mood && 'bg-card',
        !mood && !isFuture && 'border-dashed hover:border-sage hover:bg-secondary/50',
        mood && 'border-transparent hover:border-foreground/30',
        isFuture && 'cursor-not-allowed bg-transparent text-muted-foreground/60',
        isToday && 'ring-2 ring-primary',
        isSelected && 'border-foreground',
      )}
    >
      <span className={cn('text-sm leading-none', isToday ? 'font-semibold' : 'font-medium')}>{dayNumber}</span>
      {mood && (
        <span className="flex w-full items-end justify-between">
          <span aria-hidden className="text-base leading-none sm:text-xl">
            {mood.emoji}
          </span>
          {count > 1 && (
            <span aria-hidden className="text-xs leading-none font-medium">
              x{count}
            </span>
          )}
        </span>
      )}
      <span className="sr-only">
        {formatLongDate(dayKey)}
        {isToday ? ' (today)' : ''}: {description}
      </span>
    </button>
  )
}
