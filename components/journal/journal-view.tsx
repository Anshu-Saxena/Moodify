'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { BookOpen, ChevronDown, Download, PenLine, Plus, Search, SearchX } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { EmptyState } from '@/components/shared/empty-state'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatLongDate, formatMonthYear } from '@/lib/dates'
import { exportJournal, type ExportFormat } from '@/lib/export'
import { MOOD_CATEGORIES, MOODS, type MoodCategoryKey } from '@/lib/moods'
import type { JournalEntry, MoodValue } from '@/lib/types'
import { cn } from '@/lib/utils'
import { EntryDialog, type DialogMode } from './entry-dialog'
import { EntryRow } from './entry-row'

interface OpenState {
  mode: DialogMode
  id?: string
}

export function JournalView() {
  const { ready, todayKey, entries, deleteEntry, loadSampleEntries, clearSampleEntries, hasSampleEntries, resetDemo } = useMoodNest()
  const [confirmReset, setConfirmReset] = useState(false)
  const [query, setQuery] = useState('')
  const [moodFilter, setMoodFilter] = useState<MoodValue | null>(null)
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState<MoodCategoryKey | null>(null)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const params = useSearchParams()
  const requestedEntry = params.get('entry')
  const requestedDate = params.get('new')
  const [open, setOpen] = useState<OpenState | null>(
    requestedEntry ? { mode: 'view', id: requestedEntry } : requestedDate ? { mode: 'new' } : null,
  )
  const [deleting, setDeleting] = useState<JournalEntry | null>(null)

  const allTags = useMemo(() => [...new Set(entries.flatMap((e) => e.tags))].sort((a, b) => a.localeCompare(b)), [entries])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const category = MOOD_CATEGORIES.find((c) => c.key === categoryFilter)
    return entries.filter((entry) => {
      if (moodFilter && entry.mood !== moodFilter) return false
      if (category && !category.values.includes(entry.mood)) return false
      if (tagFilter && !entry.tags.includes(tagFilter)) return false
      if (fromDate && entry.date < fromDate) return false
      if (toDate && entry.date > toDate) return false
      if (!q) return true
      return entry.note.toLowerCase().includes(q) || entry.tags.some((t) => t.toLowerCase().includes(q))
    })
  }, [entries, query, moodFilter, categoryFilter, tagFilter, fromDate, toDate])

  const groups = useMemo(() => {
    const map = new Map<string, JournalEntry[]>()
    for (const entry of filtered) {
      const label = formatMonthYear(entry.date)
      map.set(label, [...(map.get(label) ?? []), entry])
    }
    return [...map.entries()]
  }, [filtered])

  if (!ready) return <PageSkeleton label="Loading your journal" />

  const activeFilterCount = [moodFilter, categoryFilter, tagFilter, fromDate, toDate].filter(Boolean).length
  const filtersActive = Boolean(query) || activeFilterCount > 0
  const openEntry = open?.id ? (entries.find((e) => e.id === open.id) ?? null) : null

  function clearFilters() {
    setQuery('')
    setMoodFilter(null)
    setCategoryFilter(null)
    setTagFilter(null)
    setFromDate('')
    setToDate('')
  }

  function handleExport(format: ExportFormat) {
    if (!exportJournal(entries, todayKey, format)) {
      toast.info('Nothing to export yet', { description: 'Save at least one journal entry first.' })
      return
    }
    toast.success(format === 'csv' ? 'Journal exported as CSV' : 'Journal exported as plain text', {
      description: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} included.`,
    })
  }

  const newEntryButton = (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" disabled={entries.length === 0} onClick={() => handleExport('csv')} className="h-10 px-3.5">
        <Download aria-hidden />
        Export CSV
      </Button>
      <Button type="button" variant="outline" disabled={entries.length === 0} onClick={() => handleExport('txt')} className="h-10 px-3.5">
        <Download aria-hidden />
        Export .txt
      </Button>
      <Button type="button" onClick={() => setOpen({ mode: 'new' })} className="h-10 px-4">
        <Plus aria-hidden />
        Write an Entry
      </Button>
    </div>
  )

  return (
    <>
      <PageHeader
        title="Your Journal"
        description="A place for your thoughts, feelings, and little moments."
        actions={newEntryButton}
      />

      {hasSampleEntries && (
        <div className="mb-8 flex flex-col gap-3 rounded-lg bg-secondary/60 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-pretty">Entries marked &quot;Sample entry&quot; are demo data, kept separate from the ones you write.</p>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={clearSampleEntries}>
              Remove samples
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setConfirmReset(true)}>
              Reset demo
            </Button>
          </div>
        </div>
      )}

      {entries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Your journal starts with one small moment."
          description="Whenever you're ready, write a little about your day."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={() => setOpen({ mode: 'new' })}>
                <PenLine aria-hidden />
                Write your first entry
              </Button>
              <Button type="button" variant="outline" onClick={loadSampleEntries}>
                Load sample entries
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <section aria-label="Search and filter entries" className="mb-8 space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative max-w-md flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <label htmlFor="journal-search" className="sr-only">
                  Search notes and tags
                </label>
                <Input
                  id="journal-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search notes and tags"
                  className="h-10 bg-card pl-9"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-10 justify-between gap-2 px-4"
                aria-expanded={filtersOpen}
                aria-controls="journal-filters"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                <ChevronDown aria-hidden className={cn('transition-transform', filtersOpen && 'rotate-180')} />
              </Button>
            </div>

            <div id="journal-filters" hidden={!filtersOpen} className="space-y-4 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by mood category">
              <span className="mr-1 w-16 text-sm text-muted-foreground">Category</span>
              {MOOD_CATEGORIES.map((category) => {
                const active = categoryFilter === category.key
                return (
                  <button
                    key={category.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategoryFilter(active ? null : category.key)}
                    className={chipClass(active)}
                  >
                    {category.label}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Filter by date range">
              <span className="mr-1 w-16 text-sm text-muted-foreground">Dates</span>
              <label className="flex items-center gap-2 text-sm">
                From
                <Input
                  type="date"
                  value={fromDate}
                  max={toDate || undefined}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-9 w-40 bg-background"
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                To
                <Input
                  type="date"
                  value={toDate}
                  min={fromDate || undefined}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-9 w-40 bg-background"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by mood level">
              <span className="mr-1 w-16 text-sm text-muted-foreground">Mood</span>
              {MOODS.map((mood) => {
                const active = moodFilter === mood.value
                return (
                  <button
                    key={mood.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMoodFilter(active ? null : mood.value)}
                    className={chipClass(active)}
                  >
                    <span aria-hidden className="size-2.5 rounded-full" style={{ backgroundColor: mood.color }} />
                    {mood.label}
                  </button>
                )
              })}
            </div>

            {allTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by tag">
                <span className="mr-1 w-16 text-sm text-muted-foreground">Tag</span>
                {allTags.map((tag) => {
                  const active = tagFilter === tag
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setTagFilter(active ? null : tag)}
                      className={chipClass(active)}
                    >
                      {tag}
                    </button>
                  )
                })}
              </div>
            )}
            </div>

            <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
              <span>
                Showing {filtered.length} of {entries.length}
              </span>
              {filtersActive && (
                <Button type="button" variant="link" size="sm" onClick={clearFilters} className="h-auto p-0">
                  Clear filters
                </Button>
              )}
            </div>
          </section>

          {filtered.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No entries match"
              description="Try a different word, or remove a filter to see more of your journal."
              action={
                <Button type="button" variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="space-y-10">
              {groups.map(([month, list]) => (
                <section key={month} aria-labelledby={`month-${month}`}>
                  <h2 id={`month-${month}`} className="mb-1 border-b pb-3 font-serif text-xl">
                    {month}
                  </h2>
                  <ul className="divide-y">
                    {list.map((entry) => (
                      <EntryRow
                        key={entry.id}
                        entry={entry}
                        onOpen={(e) => setOpen({ mode: 'view', id: e.id })}
                        onEdit={(e) => setOpen({ mode: 'edit', id: e.id })}
                        onDelete={setDeleting}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      <EntryDialog
        mode={open?.mode ?? null}
        entry={openEntry}
        initialDate={requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : undefined}
        onModeChange={(mode, id) => setOpen({ mode, id })}
        onClose={() => setOpen(null)}
        onDelete={(id) => {
          const target = entries.find((e) => e.id === id)
          setOpen(null)
          if (target) setDeleting(target)
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title="Delete this entry?"
        description={
          deleting
            ? `The entry from ${formatLongDate(deleting.date)} will be removed from this demo session. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete entry"
        onConfirm={() => {
          if (!deleting) return
          deleteEntry(deleting.id)
          toast.success('Entry deleted')
        }}
      />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset the demo?"
        description="Your changes in this session will be replaced with the original sample data."
        confirmLabel="Reset demo"
        destructive={false}
        onConfirm={() => {
          resetDemo()
          toast.success('Demo reset')
        }}
      />
    </>
  )
}

function chipClass(active: boolean) {
  return cn(
    'inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    active
      ? 'border-sage bg-secondary font-medium text-foreground'
      : 'border-border bg-card text-muted-foreground hover:border-sage/60 hover:text-foreground',
  )
}
