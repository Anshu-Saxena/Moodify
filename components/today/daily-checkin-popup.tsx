'use client'

import { useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { MoodSelector } from '@/components/mood/mood-selector'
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
import { Textarea } from '@/components/ui/textarea'
import { getMood, NOTE_MAX_LENGTH } from '@/lib/moods'
import { getJournalSaveErrorMessage } from '@/lib/supabase/journal-errors'
import type { MoodValue } from '@/lib/types'

export function DailyCheckinPopup() {
  const { ready, authUser, onboardingCompleted, todayKey, todayCheckin, dailyPopupSkipped, skipDailyPopup, saveCheckin } =
    useMoodNest()

  const shouldShow = Boolean(ready && authUser && onboardingCompleted && todayKey && !todayCheckin && !dailyPopupSkipped)

  return (
    <Dialog
      open={shouldShow}
      onOpenChange={(open) => {
        if (!open) skipDailyPopup()
      }}
    >
      <DialogContent showCloseButton={false} className="max-h-[90dvh] gap-5 overflow-y-auto p-6 sm:max-w-xl">
        {shouldShow && <DailyCheckinPopupForm key={`${authUser?.id}-${todayKey}`} onSkip={skipDailyPopup} onSave={saveCheckin} />}
      </DialogContent>
    </Dialog>
  )
}

function DailyCheckinPopupForm({
  onSkip,
  onSave,
}: {
  onSkip: () => void
  onSave: (input: { mood: MoodValue; tags: string[]; note: string }) => Promise<unknown>
}) {
  const noteId = useId()
  const moodErrorId = useId()
  const [mood, setMood] = useState<MoodValue | null>(null)
  const [note, setNote] = useState('')
  const [moodError, setMoodError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaveError(null)

    if (mood === null) {
      setMoodError('Choose how you are feeling before saving.')
      return
    }

    setSaving(true)
    try {
      await onSave({ mood, tags: [], note: note.trim() })
      const chosen = getMood(mood)
      toast.success('Check-in saved', {
        description: `${chosen.emoji} ${chosen.label} (${mood}/5) recorded for today.`,
      })
    } catch (error) {
      const message = getJournalSaveErrorMessage(error)
      setSaveError(message)
      toast.error('We could not save your check-in', { description: message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <DialogHeader className="space-y-2 text-left">
        <DialogTitle className="font-serif text-2xl font-medium">How are you feeling today?</DialogTitle>
        <DialogDescription className="text-base leading-relaxed text-muted-foreground">
          Take a moment for yourself. Choose the mood that feels closest to how you feel right now.
        </DialogDescription>
      </DialogHeader>

      <fieldset className="min-w-0">
        <legend className="sr-only">Mood options</legend>
        <MoodSelector
          name="daily-popup-mood"
          compact
          value={mood}
          invalid={Boolean(moodError)}
          describedBy={moodError ? moodErrorId : undefined}
          onChange={(value) => {
            setMood(value)
            setMoodError(null)
            setSaveError(null)
          }}
        />
        {moodError && (
          <p id={moodErrorId} role="alert" className="mt-3 text-sm text-destructive">
            {moodError}
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor={noteId} className="mb-2 block text-sm font-medium">
          Journal note (optional)
        </label>
        <Textarea
          id={noteId}
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          onChange={(e) => {
            setNote(e.target.value)
            setSaveError(null)
          }}
          placeholder="Would you like to remember anything about today?"
          className="min-h-28 resize-y bg-background p-3.5 text-base leading-relaxed md:text-base"
        />
      </div>

      {saveError && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {saveError}
        </p>
      )}

      <DialogFooter className="-mx-6 -mb-6 flex-row items-center justify-between gap-2 px-6 py-4 sm:justify-between">
        <Button type="button" variant="ghost" onClick={onSkip} disabled={saving}>
          Skip for now
        </Button>
        <Button type="submit" disabled={saving} className="px-5">
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? 'Saving...' : 'Save Check-in'}
        </Button>
      </DialogFooter>
    </form>
  )
}
