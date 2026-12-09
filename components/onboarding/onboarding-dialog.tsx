'use client'

import { useState } from 'react'
import { BookOpen, CalendarDays, PenLine } from 'lucide-react'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { MOODS } from '@/lib/moods'
import { cn } from '@/lib/utils'

const STEPS = [
  {
    eyebrow: 'Welcome to MOODIFY',
    title: 'Check in with how you feel',
    description:
      'Take a quiet moment each day to notice your mood from 1 to 5 and add optional tags for what is shaping your day.',
    icon: PenLine,
    detail: 'No streaks to maintain or scores to chase—just a calm place to pause.',
  },
  {
    eyebrow: 'Private by design',
    title: 'Write as much or as little as you want',
    description:
      'Add a journal note, follow a gentle optional reflection prompt, or skip writing and save your check-in as it is.',
    icon: BookOpen,
    detail: 'Your entries stay in your own journal and can be edited, exported, or removed anytime.',
  },
  {
    eyebrow: 'Your own patterns',
    title: 'Look back at your calendar and reflections',
    description:
      'See your recorded moods across the month, review weekly observations based on your saved entries, and notice what feels steady.',
    icon: CalendarDays,
    detail: 'MOODIFY reflects what you record—it never diagnoses or tells you how you should feel.',
  },
] as const

export function OnboardingDialog() {
  const { ready, onboardingCompleted, completeOnboarding } = useMoodNest()
  const [step, setStep] = useState(0)

  const open = ready && !onboardingCompleted
  const current = STEPS[step]
  const Icon = current.icon
  const isLast = step === STEPS.length - 1

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setStep(0)
      completeOnboarding()
    }
  }

  function handleSkip() {
    setStep(0)
    completeOnboarding()
  }

  function handleNext() {
    if (isLast) {
      setStep(0)
      completeOnboarding()
      return
    }
    setStep((prev) => Math.min(STEPS.length - 1, prev + 1))
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="gap-6 p-6 sm:max-w-lg">
        <div className="flex items-center justify-between gap-4">
          <span className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            {current.eyebrow}
          </span>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            Step {step + 1} of {STEPS.length}
          </span>
        </div>

        <DialogHeader className="space-y-3 text-left">
          <div className="flex size-11 items-center justify-center rounded-xl bg-secondary text-foreground">
            <Icon className="size-5" aria-hidden />
          </div>
          <DialogTitle className="font-serif text-2xl leading-snug font-medium">{current.title}</DialogTitle>
          <DialogDescription className="text-base leading-relaxed text-muted-foreground">
            {current.description}
          </DialogDescription>
        </DialogHeader>

        {step === 0 && (
          <ul aria-label="Mood scale preview" className="grid grid-cols-5 gap-1.5 rounded-xl border bg-background p-3">
            {MOODS.map((mood) => (
              <li key={mood.value} className="flex flex-col items-center gap-1 text-center">
                <span
                  aria-hidden
                  className="flex size-8 items-center justify-center rounded-full text-base leading-none"
                  style={{ backgroundColor: mood.color }}
                >
                  {mood.emoji}
                </span>
                <span className="text-xs text-muted-foreground">{mood.label}</span>
              </li>
            ))}
          </ul>
        )}

        <p className="rounded-lg bg-secondary/50 px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
          {current.detail}
        </p>

        <div className="flex items-center justify-center gap-2" aria-hidden>
          {STEPS.map((_, index) => (
            <span
              key={index}
              className={cn(
                'h-1.5 rounded-full transition-colors',
                index === step ? 'w-6 bg-primary' : 'w-2 bg-border',
              )}
            />
          ))}
        </div>

        <DialogFooter className="-mx-6 -mb-6 flex-row items-center justify-between gap-2 px-6 py-4 sm:justify-between">
          <Button type="button" variant="ghost" onClick={handleSkip}>
            Skip
          </Button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button type="button" variant="outline" onClick={() => setStep((prev) => Math.max(0, prev - 1))}>
                Back
              </Button>
            )}
            <Button type="button" onClick={handleNext}>
              {isLast ? 'Get Started' : 'Next'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
