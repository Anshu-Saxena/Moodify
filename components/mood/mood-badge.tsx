import { getMood } from '@/lib/moods'
import type { MoodValue } from '@/lib/types'
import { cn } from '@/lib/utils'

export function MoodBadge({ value, className }: { value: MoodValue; className?: string }) {
  const mood = getMood(value)
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm font-medium', className)}>
      <span
        className="flex size-7 items-center justify-center rounded-full text-base leading-none"
        style={{ backgroundColor: mood.color }}
        aria-hidden
      >
        {mood.emoji}
      </span>
      {mood.label}
      <span className="font-normal text-muted-foreground">({mood.value}/5)</span>
    </span>
  )
}
