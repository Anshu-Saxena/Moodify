'use client'

import { Check } from 'lucide-react'
import { MOODS } from '@/lib/moods'
import type { MoodValue } from '@/lib/types'
import { cn } from '@/lib/utils'

interface MoodSelectorProps {
  name: string
  value: MoodValue | null
  onChange: (value: MoodValue) => void
  compact?: boolean
  invalid?: boolean
  describedBy?: string
}

export function MoodSelector({ name, value, onChange, compact, invalid, describedBy }: MoodSelectorProps) {
  return (
    <div role="radiogroup" aria-describedby={describedBy} className="grid grid-cols-5 gap-1.5 sm:gap-3">
      {MOODS.map((mood) => {
        const selected = value === mood.value
        return (
          <label key={mood.value} className="relative block cursor-pointer">
            <input
              type="radio"
              name={name}
              value={mood.value}
              checked={selected}
              onChange={() => onChange(mood.value)}
              aria-invalid={invalid || undefined}
              className="peer sr-only"
            />
            <span
              className={cn(
                'flex h-full flex-col items-center gap-2 rounded-xl border bg-card px-1 text-center transition-colors',
                'peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:border-sage/60',
                compact ? 'py-3' : 'py-4 sm:py-5',
                selected ? 'border-sage bg-secondary ring-1 ring-sage' : 'border-border',
                invalid && !selected && 'border-destructive/50',
              )}
            >
              <span
                className="flex size-10 items-center justify-center rounded-full"
                style={{ backgroundColor: mood.color }}
              >
                <span className="text-xl leading-none" aria-hidden>
                  {mood.emoji}
                </span>
              </span>
              <span className="font-serif text-lg leading-none">{mood.value}</span>
              <span className="text-sm leading-tight text-balance">{mood.label}</span>
            </span>
            {selected && (
              <span
                aria-hidden
                className="absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground"
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
            )}
          </label>
        )
      })}
    </div>
  )
}
