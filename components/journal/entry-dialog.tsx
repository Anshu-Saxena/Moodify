'use client'

import { Pencil, Trash2, Watch } from 'lucide-react'
import { MoodBadge } from '@/components/mood/mood-badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatLongDate, formatTime } from '@/lib/dates'
import type { JournalEntry } from '@/lib/types'
import { EntryEditor } from './entry-editor'

export type DialogMode = 'view' | 'edit' | 'new'

interface EntryDialogProps {
  mode: DialogMode | null
  entry: JournalEntry | null
  initialDate?: string
  onModeChange: (mode: DialogMode, entryId?: string) => void
  onClose: () => void
  onDelete: (id: string) => void
}

export function EntryDialog({ mode, entry, initialDate, onModeChange, onClose, onDelete }: EntryDialogProps) {
  const visible = mode === 'new' || (mode !== null && entry !== null)

  return (
    <Dialog open={visible} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] gap-5 overflow-y-auto sm:max-w-2xl">
        {mode === 'new' && (
          <>
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl">New journal entry</DialogTitle>
              <DialogDescription>Write about any day, today or in the past. Each day keeps one check-in.</DialogDescription>
            </DialogHeader>
            <EntryEditor
              initialDate={initialDate}
              onCancel={onClose}
              onSaved={(saved) => onModeChange('view', saved.id)}
              onEditExisting={(existing) => onModeChange('edit', existing.id)}
            />
          </>
        )}

        {mode === 'edit' && entry && (
          <>
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl">Edit entry</DialogTitle>
              <DialogDescription>Changes are saved to this demo session.</DialogDescription>
            </DialogHeader>
            <EntryEditor
              key={entry.id}
              entry={entry}
              onCancel={() => onModeChange('view', entry.id)}
              onSaved={(saved) => onModeChange('view', saved.id)}
              onEditExisting={(existing) => onModeChange('edit', existing.id)}
            />
          </>
        )}

        {mode === 'view' && entry && (
          <>
            <DialogHeader>
              <DialogTitle className="font-serif text-2xl">{formatLongDate(entry.date)}</DialogTitle>
              <DialogDescription>
                {entry.source === 'device' ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Watch className="size-4" aria-hidden />
                    Drafted from device data and reviewed by you
                  </span>
                ) : entry.sample ? (
                  `Sample entry, last edited at ${formatTime(entry.updatedAt)}`
                ) : (
                  `Written by you, last edited at ${formatTime(entry.updatedAt)}`
                )}
              </DialogDescription>
            </DialogHeader>

            <MoodBadge value={entry.mood} />

            {entry.title && <h3 className="font-serif text-xl">{entry.title}</h3>}

            {entry.tags.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Tags">
                {entry.tags.map((tag) => (
                  <li key={tag} className="rounded-md bg-secondary/70 px-2.5 py-1 text-sm">
                    {tag}
                  </li>
                ))}
              </ul>
            )}

            {entry.note ? (
              <p className="text-base leading-8 whitespace-pre-wrap text-pretty">{entry.note}</p>
            ) : (
              <p className="text-muted-foreground">No note was written for this day.</p>
            )}

            {entry.emotions && entry.emotions.length > 0 && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Emotions:</span> {entry.emotions.join(', ')}
              </p>
            )}

            {entry.activities && entry.activities.length > 0 && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Activities:</span> {entry.activities.join(', ')}
              </p>
            )}

            {entry.aiAnalysis && (
              <section aria-label="Journal analysis notes" className="space-y-2 rounded-lg bg-secondary/50 p-4 text-sm">
                <p className="font-medium">Analysis confidence: {entry.aiAnalysis.confidence}</p>
                {entry.aiAnalysis.importantEvents && entry.aiAnalysis.importantEvents.length > 0 && (
                  <p>Important events: {entry.aiAnalysis.importantEvents.join(', ')}</p>
                )}
                {entry.aiAnalysis.sleepObservation && <p>Sleep: {entry.aiAnalysis.sleepObservation}</p>}
                {entry.aiAnalysis.activityObservation && <p>Activity: {entry.aiAnalysis.activityObservation}</p>}
                {entry.aiAnalysis.gentleReflection && <p>{entry.aiAnalysis.gentleReflection}</p>}
                {entry.aiAnalysis.evidence.length > 0 && (
                  <p className="text-muted-foreground">
                    Evidence: {entry.aiAnalysis.evidence.map((phrase) => `“${phrase}”`).join(' · ')}
                  </p>
                )}
              </section>
            )}

            <DialogFooter className="sm:justify-between">
              <Button type="button" variant="destructive" onClick={() => onDelete(entry.id)}>
                <Trash2 aria-hidden />
                Delete entry
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  Close
                </Button>
                <Button type="button" onClick={() => onModeChange('edit', entry.id)}>
                  <Pencil aria-hidden />
                  Edit
                </Button>
              </div>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
