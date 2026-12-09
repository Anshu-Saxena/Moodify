'use client'

import { useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { MoodSelector } from '@/components/mood/mood-selector'
import { ReflectionPrompt } from '@/components/mood/reflection-prompt'
import { TagPicker } from '@/components/mood/tag-picker'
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
import { formatLongDate } from '@/lib/dates'
import { NOTE_MAX_LENGTH } from '@/lib/moods'
import type { MoodValue } from '@/lib/types'

interface PastCheckinDialogProps {
  /** Day being filled in, or null when closed */
  date: string | null
  onClose: () => void
}

export function PastCheckinDialog({ date, onClose }: PastCheckinDialogProps) {
  return (
    <Dialog open={date !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] gap-5 overflow-y-auto sm:max-w-xl">
        {date && <PastCheckinForm key={date} date={date} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  )
}

function PastCheckinForm({ date, onClose }: { date: string; onClose: () => void }) {
  const { saveCheckinForDate } = useMoodNest()
  const noteId = useId()
  const [mood, setMood] = useState<MoodValue | null>(null)
  const [note, setNote] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [promptSkipped, setPromptSkipped] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (mood === null) {
      setError('Choose how that day felt before saving.')
      return
    }
    setSaving(true)
    try {
      await saveCheckinForDate(date, { mood, tags, note: note.trim() })
      toast.success('Check-in saved', { description: `Added to ${formatLongDate(date)}.` })
      onClose()
    } catch {
      toast.error('We could not save this check-in', { description: 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <DialogHeader>
        <DialogTitle className="font-serif text-2xl">Check in for {formatLongDate(date)}</DialogTitle>
        <DialogDescription>Add how that day felt, looking back. It stays in this demo session.</DialogDescription>
      </DialogHeader>

      <fieldset>
        <legend className="mb-3 text-sm font-medium">Mood</legend>
        <MoodSelector
          name={`past-mood-${date}`}
          value={mood}
          compact
          invalid={Boolean(error)}
          onChange={(value) => {
            setMood(value)
            setError(null)
          }}
        />
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </fieldset>

      <div>
        <label htmlFor={noteId} className="mb-2 block text-sm font-medium">
          Note (optional)
        </label>
        <ReflectionPrompt
          mood={mood}
          skipped={promptSkipped}
          onSkip={() => setPromptSkipped(true)}
          onRestore={() => setPromptSkipped(false)}
        />
        <Textarea
          id={noteId}
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          onChange={(e) => setNote(e.target.value)}
          className="min-h-28 resize-y bg-card p-3 leading-relaxed"
        />
      </div>

      <fieldset>
        <legend className="mb-3 text-sm font-medium">Tags</legend>
        <TagPicker value={tags} onChange={setTags} />
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? 'Saving...' : 'Save check-in'}
        </Button>
      </DialogFooter>
    </form>
  )
}
