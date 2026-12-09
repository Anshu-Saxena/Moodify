import { Pencil, Trash2, Watch } from 'lucide-react'
import { MoodBadge } from '@/components/mood/mood-badge'
import { Button } from '@/components/ui/button'
import { parseDateKey } from '@/lib/dates'
import type { JournalEntry } from '@/lib/types'

interface EntryRowProps {
  entry: JournalEntry
  onOpen: (entry: JournalEntry) => void
  onEdit: (entry: JournalEntry) => void
  onDelete: (entry: JournalEntry) => void
}

const PREVIEW_THRESHOLD = 170

export function EntryRow({ entry, onOpen, onEdit, onDelete }: EntryRowProps) {
  const date = parseDateKey(entry.date)
  const weekday = date.toLocaleDateString('en-GB', { weekday: 'short' })
  const longDate = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const isLong = entry.note.length > PREVIEW_THRESHOLD || entry.note.split('\n').length > 3

  return (
    <li className="flex items-stretch gap-1 py-3 sm:py-4">
      <button
        type="button"
        onClick={() => onOpen(entry)}
        aria-label={`Read entry from ${longDate}`}
        className="flex min-w-0 flex-1 gap-4 rounded-lg px-2 py-2 text-left outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 sm:gap-6 sm:px-3"
      >
        <span className="flex w-12 shrink-0 flex-col items-center pt-0.5">
          <span className="font-serif text-3xl leading-none">{date.getDate()}</span>
          <span className="mt-1.5 text-sm text-muted-foreground">{weekday}</span>
        </span>
        <span className="min-w-0 flex-1 space-y-2.5">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <MoodBadge value={entry.mood} />
            {entry.source === 'device' && (
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
                <Watch className="size-3.5" aria-hidden />
                From device data
              </span>
            )}
            {entry.sample && <span className="text-sm text-muted-foreground">Sample entry</span>}
          </span>
          {entry.title && <span className="block font-medium">{entry.title}</span>}
          {entry.note ? (
            <span className="line-clamp-3 block text-base leading-relaxed text-pretty text-foreground/90">{entry.note}</span>
          ) : (
            <span className="block text-muted-foreground italic">No note for this day.</span>
          )}
          {isLong && <span className="block text-sm font-medium text-primary underline-offset-4">Read full entry</span>}
          {entry.tags.length > 0 && (
            <span className="flex flex-wrap gap-1.5">
              {entry.tags.map((tag) => (
                <span key={tag} className="rounded-md bg-secondary/70 px-2 py-0.5 text-sm text-secondary-foreground">
                  {tag}
                </span>
              ))}
            </span>
          )}
        </span>
      </button>
      <div className="flex shrink-0 flex-col justify-start gap-1 sm:flex-row">
        <Button type="button" variant="ghost" size="icon" onClick={() => onEdit(entry)} className="size-9">
          <Pencil aria-hidden />
          <span className="sr-only">Edit entry from {longDate}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onDelete(entry)}
          className="size-9 text-destructive hover:text-destructive"
        >
          <Trash2 aria-hidden />
          <span className="sr-only">Delete entry from {longDate}</span>
        </Button>
      </div>
    </li>
  )
}
