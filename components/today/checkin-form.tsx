'use client'

import { useId, useRef, useState } from 'react'
import { CircleCheck, CircleDot, Loader2, PencilLine } from 'lucide-react'
import { toast } from 'sonner'
import { MoodSelector } from '@/components/mood/mood-selector'
import { ReflectionPrompt } from '@/components/mood/reflection-prompt'
import { TagPicker } from '@/components/mood/tag-picker'
import { VoiceJournalInput } from '@/components/mood/voice-journal-input'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { formatTime } from '@/lib/dates'
import { getMood, NOTE_MAX_LENGTH } from '@/lib/moods'
import { getJournalSaveErrorMessage } from '@/lib/supabase/journal-errors'
import type { MoodValue } from '@/lib/types'
import { cn } from '@/lib/utils'

export function CheckinForm() {
  const { todayCheckin, saveCheckin } = useMoodNest()
  const noteId = useId()
  const moodErrorId = useId()
  const moodGroupRef = useRef<HTMLFieldSetElement>(null)

  const [mood, setMood] = useState<MoodValue | null>(todayCheckin?.mood ?? null)
  const [note, setNote] = useState(todayCheckin?.note ?? '')
  const [tags, setTags] = useState<string[]>(todayCheckin?.tags ?? [])
  const [promptSkipped, setPromptSkipped] = useState(false)
  const [moodError, setMoodError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const dirty = todayCheckin
    ? todayCheckin.mood !== mood ||
      todayCheckin.note !== note ||
      todayCheckin.tags.length !== tags.length ||
      todayCheckin.tags.some((t) => !tags.includes(t))
    : mood !== null || note.length > 0 || tags.length > 0

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (mood === null) {
      setMoodError('Choose how you are feeling before saving.')
      moodGroupRef.current?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus()
      return
    }
    setSaving(true)
    try {
      const wasUpdate = Boolean(todayCheckin)
      await saveCheckin({ mood, tags, note: note.trim() })
      const label = getMood(mood)
      toast.success(wasUpdate ? 'Check-in updated' : 'Check-in saved', {
        description: `Mood ${mood}/5 (${label.label})${tags.length ? ` with ${tags.join(', ')}` : ''}. Saved to this demo session.`,
      })
    } catch (error) {
      const message = getJournalSaveErrorMessage(error)
      toast.error('We could not save your check-in', { description: message })
    } finally {
      setSaving(false)
    }
  }

  const nearLimit = note.length > NOTE_MAX_LENGTH * 0.9

  return (
    <form id="checkin-form" onSubmit={handleSubmit} noValidate className="scroll-mt-8 space-y-10">
      <fieldset ref={moodGroupRef} className="min-w-0">
        <legend className="mb-1 font-serif text-2xl font-medium">How are you feeling today?</legend>
        <p className="mb-5 text-muted-foreground">Pick the option that fits best right now. You can change it later.</p>
        <MoodSelector
          name="mood"
          value={mood}
          invalid={Boolean(moodError)}
          describedBy={moodError ? moodErrorId : undefined}
          onChange={(value) => {
            setMood(value)
            setMoodError(null)
          }}
        />
        {moodError && (
          <p id={moodErrorId} role="alert" className="mt-3 text-sm text-destructive">
            {moodError}
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor={noteId} className="mb-1 block font-serif text-2xl font-medium">
          Anything you want to remember?
        </label>
        <p className="mb-4 text-muted-foreground">Write as much or as little as you like. This stays private to you.</p>
        <ReflectionPrompt
          mood={mood}
          skipped={promptSkipped}
          onSkip={() => setPromptSkipped(true)}
          onRestore={() => setPromptSkipped(false)}
        />
        <VoiceJournalInput
          note={note}
          maxLength={NOTE_MAX_LENGTH}
          onNoteChange={setNote}
          disabled={saving}
        />
        <Textarea
          id={noteId}
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What happened today? How did your body and mind feel?"
          className="min-h-40 resize-y bg-card p-4 text-base leading-relaxed md:text-base"
        />
        <p
          className={cn('mt-2 text-right text-sm text-muted-foreground', nearLimit && 'font-medium text-foreground')}
          aria-live="polite"
        >
          {note.length} / {NOTE_MAX_LENGTH} characters
        </p>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-1 font-serif text-2xl font-medium">What is it connected to?</legend>
        <p className="mb-4 text-muted-foreground">Tags help you notice patterns later.</p>
        <TagPicker value={tags} onChange={setTags} />
      </fieldset>

      <div className="sticky bottom-20 z-10 -mx-2 flex flex-col gap-3 rounded-xl border bg-card/95 p-3 backdrop-blur-none sm:flex-row sm:items-center sm:justify-between lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <SaveStatus
          dirty={dirty}
          savedAt={todayCheckin?.updatedAt}
          hasSaved={Boolean(todayCheckin)}
        />
        <Button type="submit" size="lg" disabled={saving} className="h-11 px-6 text-base">
          {saving ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {saving ? 'Saving...' : todayCheckin ? 'Update check-in' : 'Save check-in'}
        </Button>
      </div>
    </form>
  )
}

function SaveStatus({ dirty, hasSaved, savedAt }: { dirty: boolean; hasSaved: boolean; savedAt?: string }) {
  let Icon = CircleDot
  let text = 'Not saved yet'
  if (hasSaved && !dirty && savedAt) {
    Icon = CircleCheck
    text = `Saved today at ${formatTime(savedAt)}`
  } else if (dirty && hasSaved) {
    Icon = PencilLine
    text = 'Unsaved changes'
  } else if (dirty) {
    Icon = PencilLine
    text = 'Not saved yet'
  }

  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Icon className={cn('size-4', hasSaved && !dirty && 'text-primary')} aria-hidden />
      <span>{text}</span>
      <span className="text-muted-foreground/80">Demo session only</span>
    </p>
  )
}
