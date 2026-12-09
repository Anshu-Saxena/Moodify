'use client'

import { useId, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { MoodSelector } from '@/components/mood/mood-selector'
import { TagPicker } from '@/components/mood/tag-picker'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { NOTE_MAX_LENGTH } from '@/lib/moods'
import type { DeviceMetrics, DeviceState, MoodValue } from '@/lib/types'
import { generateDraft } from '@/lib/wearable'

interface DraftEntryProps {
  metrics: DeviceMetrics
  permissions: DeviceState['permissions']
}

export function DraftEntry({ metrics, permissions }: DraftEntryProps) {
  const draft = useMemo(() => generateDraft(metrics, permissions), [metrics, permissions])
  // Remount when the draft text changes so the editable note restarts from the new draft.
  return <DraftForm key={draft.text} draft={draft} />
}

function DraftForm({ draft }: { draft: ReturnType<typeof generateDraft> }) {
  const { addDeviceEntry } = useMoodNest()
  const noteId = useId()
  const errorId = useId()
  const [mood, setMood] = useState<MoodValue | null>(null)
  const [note, setNote] = useState(draft.text)
  const [tags, setTags] = useState<string[]>([])
  const [moodError, setMoodError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (mood === null) {
      setMoodError('Choose how you felt. The device cannot decide this for you.')
      return
    }
    setSaving(true)
    try {
      await addDeviceEntry({ mood, note: note.trim(), tags })
      toast.success('Entry saved to your journal', { description: 'Saved to this demo session.' })
      setMood(null)
      setTags([])
    } catch {
      toast.error('We could not save this entry', { description: 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="draft-heading">
      <h2 id="draft-heading" className="text-2xl font-medium">
        Draft journal entry
      </h2>
      <p className="mt-1 mb-6 text-muted-foreground">
        We wrote what your device recorded. Choose your mood and edit the words before saving.
      </p>

      <form onSubmit={handleSubmit} noValidate className="space-y-8">
        <fieldset>
          <legend className="mb-3 font-medium">How did the day feel?</legend>
          <MoodSelector
            name="device-mood"
            value={mood}
            invalid={Boolean(moodError)}
            describedBy={moodError ? errorId : undefined}
            onChange={(value) => {
              setMood(value)
              setMoodError(null)
            }}
          />
          {moodError && (
            <p id={errorId} role="alert" className="mt-3 text-sm text-destructive">
              {moodError}
            </p>
          )}
        </fieldset>

        <div>
          <label htmlFor={noteId} className="mb-1 block font-medium">
            Your note
          </label>
          <p className="mb-3 text-sm text-muted-foreground">{draft.question}</p>
          <Textarea
            id={noteId}
            value={note}
            maxLength={NOTE_MAX_LENGTH}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-40 resize-y bg-card p-4 text-base leading-relaxed md:text-base"
          />
          <p className="mt-2 text-right text-sm text-muted-foreground">
            {note.length} / {NOTE_MAX_LENGTH} characters
          </p>
        </div>

        <fieldset>
          <legend className="mb-3 font-medium">Tags</legend>
          <TagPicker value={tags} onChange={setTags} />
        </fieldset>

        <Button type="submit" size="lg" disabled={saving} className="h-11 px-6 text-base">
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? 'Saving...' : 'Save to journal'}
        </Button>
      </form>
    </section>
  )
}
