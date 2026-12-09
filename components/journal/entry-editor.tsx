'use client'

import { useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { MoodSelector } from '@/components/mood/mood-selector'
import { TagPicker } from '@/components/mood/tag-picker'
import { VoiceJournalInput } from '@/components/mood/voice-journal-input'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatLongDate } from '@/lib/dates'
import { NOTE_MAX_LENGTH } from '@/lib/moods'
import type { JournalEntry, MoodValue } from '@/lib/types'
import { cn } from '@/lib/utils'

interface EntryEditorProps {
  /** The entry being edited. Leave out to write a new one. */
  entry?: JournalEntry
  initialDate?: string
  onCancel: () => void
  onSaved: (entry: JournalEntry) => void
  onEditExisting: (entry: JournalEntry) => void
}

export function EntryEditor({ entry, initialDate, onCancel, onSaved, onEditExisting }: EntryEditorProps) {
  const { todayKey, entries, createEntry, updateEntry } = useMoodNest()
  const dateId = useId()
  const dateErrorId = useId()
  const noteId = useId()
  const moodErrorId = useId()

  const [date, setDate] = useState(entry?.date ?? initialDate ?? todayKey)
  const [mood, setMood] = useState<MoodValue | null>(entry?.mood ?? null)
  const [note, setNote] = useState(entry?.note ?? '')
  const [tags, setTags] = useState<string[]>(entry?.tags ?? [])
  const [moodError, setMoodError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const checksForConflict = !entry || entry.source === 'checkin'
  const conflict = checksForConflict
    ? entries.find((e) => e.id !== entry?.id && e.source === 'checkin' && e.date === date)
    : undefined

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!date) {
      setDateError('Choose the date this entry is for.')
      return
    }
    if (date > todayKey) {
      setDateError('Entries cannot be dated in the future.')
      return
    }
    if (mood === null) {
      setMoodError('Choose how you were feeling before saving.')
      return
    }
    if (conflict) return

    setSaving(true)
    try {
      const input = { mood, tags, note: note.trim() }
      const saved = entry ? await updateEntry(entry.id, { ...input, date }) : await createEntry(date, input)
      toast.success(entry ? 'Entry updated' : 'Entry saved', {
        description: `${formatLongDate(saved.date)} is in your journal and your weekly view.`,
      })
      onSaved(saved)
    } catch {
      toast.error('We could not save this entry', { description: 'Please try again.' })
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-7">
      <div>
        <label htmlFor={dateId} className="mb-2 block text-sm font-medium">
          Date
        </label>
        <Input
          id={dateId}
          type="date"
          value={date}
          max={todayKey}
          aria-invalid={dateError ? true : undefined}
          aria-describedby={dateError ? dateErrorId : undefined}
          onChange={(e) => {
            setDate(e.target.value)
            setDateError(null)
          }}
          className="h-10 w-full max-w-52 bg-card"
        />
        {dateError && (
          <p id={dateErrorId} role="alert" className="mt-2 text-sm text-destructive">
            {dateError}
          </p>
        )}
        {conflict && (
          <div role="status" className="mt-3 rounded-lg bg-secondary/70 p-3 text-sm leading-relaxed">
            <p>
              You already have an entry for {formatLongDate(date)}. Each day keeps one check-in, so edit that entry or pick a
              different date.
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => onEditExisting(conflict)}>
              Edit that entry
            </Button>
          </div>
        )}
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-medium">How were you feeling?</legend>
        <MoodSelector
          name="entry-mood"
          compact
          value={mood}
          invalid={Boolean(moodError)}
          describedBy={moodError ? moodErrorId : undefined}
          onChange={(value) => {
            setMood(value)
            setMoodError(null)
          }}
        />
        {moodError && (
          <p id={moodErrorId} role="alert" className="mt-2 text-sm text-destructive">
            {moodError}
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor={noteId} className="mb-2 block text-sm font-medium">
          Your thoughts
        </label>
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
          placeholder="What happened today? How are you feeling? What do you want to remember?"
          className="min-h-56 resize-y bg-card p-4 text-base leading-8 md:text-base"
        />
        <p
          className={cn('mt-2 text-right text-sm text-muted-foreground', note.length > NOTE_MAX_LENGTH * 0.9 && 'font-medium text-foreground')}
          aria-live="polite"
        >
          {note.length} / {NOTE_MAX_LENGTH} characters
        </p>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-medium">Tags</legend>
        <TagPicker value={tags} onChange={setTags} />
      </fieldset>

      <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving} className="h-10">
          Cancel
        </Button>
        <Button type="submit" disabled={saving || Boolean(conflict)} className="h-10 px-5">
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? 'Saving...' : entry ? 'Save changes' : 'Save entry'}
        </Button>
      </div>
    </form>
  )
}
