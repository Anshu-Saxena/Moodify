'use client'

import { Button } from '@/components/ui/button'
import { getMood, getMoodReflectionPrompt } from '@/lib/moods'
import type { MoodValue } from '@/lib/types'

interface ReflectionPromptProps {
  mood: MoodValue | null
  skipped: boolean
  onSkip: () => void
  onRestore: () => void
}

export function ReflectionPrompt({ mood, skipped, onSkip, onRestore }: ReflectionPromptProps) {
  if (mood === null) return null

  const prompt = getMoodReflectionPrompt(mood)
  const moodOption = getMood(mood)

  if (skipped) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-card px-3.5 py-2 text-sm text-muted-foreground">
        <span>Reflection prompt skipped. You can save your check-in without writing.</span>
        <Button type="button" variant="link" size="sm" onClick={onRestore} className="h-auto p-0">
          Show prompt
        </Button>
      </div>
    )
  }

  return (
    <div
      role="region"
      aria-label="Optional reflection prompt"
      className="mb-4 rounded-xl border bg-secondary/45 px-4 py-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Optional prompt for {moodOption.emoji} {moodOption.label}
          </p>
          <p className="font-serif text-lg leading-snug text-foreground">{prompt.question}</p>
          <p className="text-sm leading-relaxed text-muted-foreground">{prompt.helper}</p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={onSkip} className="shrink-0 text-muted-foreground">
          Skip prompt
        </Button>
      </div>
    </div>
  )
}
