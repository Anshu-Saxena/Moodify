'use client'

import { useEffect, useId, useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { MoodSelector } from '@/components/mood/mood-selector'
import { TagPicker } from '@/components/mood/tag-picker'
import { VoiceJournalInput } from '@/components/mood/voice-journal-input'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { journalAnalysisSchema, type JournalAnalysisDraft } from '@/lib/ai/journal-analysis'
import { formatLongDate } from '@/lib/dates'
import { MOODS, NOTE_MAX_LENGTH } from '@/lib/moods'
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
  const { todayKey, entries, createEntry, updateEntry, aiAnalysisEnabled } = useMoodNest()
  const dateId = useId()
  const dateErrorId = useId()
  const noteId = useId()
  const moodErrorId = useId()
  const titleId = useId()
  const emotionsId = useId()
  const activitiesId = useId()
  const importantEventsId = useId()
  const sleepId = useId()
  const activityId = useId()
  const reflectionId = useId()
  const evidenceId = useId()

  const [date, setDate] = useState(entry?.date ?? initialDate ?? todayKey)
  const [mood, setMood] = useState<MoodValue | null>(entry?.mood ?? null)
  const [note, setNote] = useState(entry?.note ?? '')
  const [tags, setTags] = useState<string[]>(entry?.tags ?? [])
  const [analysis, setAnalysis] = useState<JournalAnalysisDraft | null>(null)
  const [title, setTitle] = useState(entry?.title ?? '')
  const [emotions, setEmotions] = useState(entry?.emotions?.join(', ') ?? '')
  const [activities, setActivities] = useState(entry?.activities?.join(', ') ?? '')
  const [importantEvents, setImportantEvents] = useState(entry?.aiAnalysis?.importantEvents?.join(', ') ?? '')
  const [sleepObservation, setSleepObservation] = useState(entry?.aiAnalysis?.sleepObservation ?? '')
  const [activityObservation, setActivityObservation] = useState(entry?.aiAnalysis?.activityObservation ?? '')
  const [gentleReflection, setGentleReflection] = useState(entry?.aiAnalysis?.gentleReflection ?? '')
  const [confidence, setConfidence] = useState<JournalAnalysisDraft['confidence'] | null>(
    entry?.aiAnalysis?.confidence ?? null,
  )
  const [evidence, setEvidence] = useState(entry?.aiAnalysis?.evidence.join('\n') ?? '')
  const [showMoodSelector, setShowMoodSelector] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null)
  const [geminiConfigurationError, setGeminiConfigurationError] = useState<string | null>(null)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [moodError, setMoodError] = useState<string | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const checksForConflict = !entry || entry.source === 'checkin'
  const conflict = checksForConflict
    ? entries.find((e) => e.id !== entry?.id && e.source === 'checkin' && e.date === date)
    : undefined

  useEffect(() => {
    let active = true

    async function checkGeminiConfiguration() {
      try {
        const response = await fetch('/api/journal/analyze', { cache: 'no-store' })
        const payload: unknown = await response.json().catch(() => null)

        if (
          !response.ok ||
          typeof payload !== 'object' ||
          payload === null ||
          !('configured' in payload) ||
          typeof payload.configured !== 'boolean'
        ) {
          throw new Error('Could not verify Gemini configuration. Refresh and try again.')
        }

        if (active) {
          setGeminiConfigured(payload.configured)
          setGeminiConfigurationError(null)
        }
      } catch {
        if (active) {
          setGeminiConfigured(false)
          setGeminiConfigurationError('Could not verify Gemini configuration. Refresh and try again.')
        }
      }
    }

    void checkGeminiConfiguration()
    return () => {
      active = false
    }
  }, [])

  async function handleAnalyze() {
    if (!aiAnalysisEnabled) {
      setAnalysisError('Enable Gemini analysis in Privacy Settings before analyzing this entry.')
      return
    }
    if (geminiConfigured !== true) {
      setAnalysisError(geminiConfigurationError ?? 'Gemini analysis is not configured on the server.')
      return
    }
    if (!note.trim()) {
      setAnalysisError('Add or transcribe a journal entry before analyzing it.')
      return
    }

    setAnalyzing(true)
    setAnalysisError(null)
    try {
      const response = await fetch('/api/journal/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript: note, date }),
      })
      const payload: unknown = await response.json().catch(() => null)

      if (!response.ok) {
        const errorPayload = payload as { error?: unknown } | null
        throw new Error(
          typeof errorPayload?.error === 'string'
            ? errorPayload.error
            : 'Could not analyze this entry. Please try again.',
        )
      }

      const result = journalAnalysisSchema.safeParse(payload)
      if (!result.success) {
        throw new Error('The analysis response was invalid. Please try again.')
      }

      setAnalysis(result.data)
      setTitle(result.data.journal_title)
      setNote(result.data.cleaned_journal_entry)
      setEmotions(result.data.emotions.join(', '))
      setActivities(result.data.activities.join(', '))
      setImportantEvents(result.data.important_events.join(', '))
      setTags(result.data.tags)
      setSleepObservation(result.data.sleep_observation ?? '')
      setActivityObservation(result.data.activity_observation ?? '')
      setGentleReflection(result.data.gentle_reflection ?? '')
      setConfidence(result.data.confidence)
      setEvidence(result.data.evidence.join('\n'))
      if (result.data.suggested_mood_score !== null) {
        setMood(result.data.suggested_mood_score)
        setMoodError(null)
      }
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : 'Could not analyze this entry. Please try again.')
    } finally {
      setAnalyzing(false)
    }
  }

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

    const emotionValues = splitCommaList(emotions)
    const activityValues = splitCommaList(activities)
    const importantEventValues = splitCommaList(importantEvents)
    const evidenceValues = splitLines(evidence)
    if (
      analysis &&
      (emotionValues.length > 8 ||
        activityValues.length > 8 ||
        importantEventValues.length > 8 ||
        evidenceValues.length > 4)
    ) {
      setAnalysisError('Use up to eight emotions, activities, and important events, and up to four evidence phrases.')
      return
    }
    if (analysis && [...emotionValues, ...activityValues].some((item) => item.length > 40)) {
      setAnalysisError('Emotion and activity labels must be 40 characters or fewer.')
      return
    }
    if (analysis && importantEventValues.some((item) => item.length > 160)) {
      setAnalysisError('Important events must be 160 characters or fewer.')
      return
    }
    if (analysis && evidenceValues.some((item) => item.length > 160)) {
      setAnalysisError('Each evidence phrase must be 160 characters or fewer.')
      return
    }

    setSaving(true)
    try {
      const aiAnalysis = confidence
        ? {
            confidence,
            evidence: evidenceValues,
            importantEvents: importantEventValues,
            sleepObservation: sleepObservation.trim() || undefined,
            activityObservation: activityObservation.trim() || undefined,
            gentleReflection: gentleReflection.trim() || undefined,
          }
        : undefined
      const input = {
        mood,
        tags,
        note: note.trim(),
        ...(analysis || entry
          ? {
              title: title.trim() || undefined,
              emotions: emotionValues,
              activities: activityValues,
              aiAnalysis: aiAnalysis ?? entry?.aiAnalysis,
            }
          : {}),
      }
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

      {analysis ? (
        <section aria-labelledby="analysis-review-heading" className="space-y-6 rounded-xl border bg-secondary/30 p-4 sm:p-6">
          <div className="space-y-1">
            <h2 id="analysis-review-heading" className="text-lg font-medium">
              Review your AI draft
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Nothing is saved until you choose Save Entry. Review and edit every part below.
            </p>
          </div>

          <div>
            <label htmlFor={titleId} className="mb-2 block text-sm font-medium">
              Journal title
            </label>
            <Input
              id={titleId}
              value={title}
              maxLength={80}
              onChange={(event) => setTitle(event.target.value)}
              className="bg-card"
              disabled={saving}
            />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Suggested mood</legend>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3">
              <p className="text-sm">
                {analysis.suggested_mood_score === null
                  ? 'Not enough evidence for a mood suggestion. Please review the transcript and choose your mood before saving.'
                  : `${analysis.suggested_mood_score} · ${analysis.mood_label}`}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowMoodSelector((shown) => !shown)}
                disabled={saving}
              >
                {showMoodSelector ? 'Hide mood choices' : mood === null ? 'Choose mood' : 'Change mood'}
              </Button>
            </div>
            {mood !== null && (
              <p className="text-sm text-muted-foreground">
                Your entry mood: {MOODS[mood - 1].value} · {MOODS[mood - 1].label}
              </p>
            )}
            {showMoodSelector && (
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
            )}
            {moodError && (
              <p id={moodErrorId} role="alert" className="text-sm text-destructive">
                {moodError}
              </p>
            )}
          </fieldset>

          <div>
            <label htmlFor={noteId} className="mb-2 block text-sm font-medium">
              Editable journal entry
            </label>
            <Textarea
              id={noteId}
              value={note}
              maxLength={NOTE_MAX_LENGTH}
              onChange={(event) => setNote(event.target.value)}
              className="min-h-48 resize-y bg-card p-4 text-base leading-8 md:text-base"
              disabled={saving}
            />
            <p className="mt-2 text-right text-sm text-muted-foreground" aria-live="polite">
              {note.length} / {NOTE_MAX_LENGTH} characters
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor={emotionsId} className="mb-2 block text-sm font-medium">
                Emotions (comma-separated)
              </label>
              <Input
                id={emotionsId}
                value={emotions}
                maxLength={334}
                onChange={(event) => setEmotions(event.target.value)}
                className="bg-card"
                disabled={saving}
              />
            </div>
            <div>
              <label htmlFor={activitiesId} className="mb-2 block text-sm font-medium">
                Activities (comma-separated)
              </label>
              <Input
                id={activitiesId}
                value={activities}
                maxLength={334}
                onChange={(event) => setActivities(event.target.value)}
                className="bg-card"
                disabled={saving}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor={importantEventsId} className="mb-2 block text-sm font-medium">
                Important events (comma-separated)
              </label>
              <Input
                id={importantEventsId}
                value={importantEvents}
                maxLength={8 * 160 + 7 * 2}
                onChange={(event) => setImportantEvents(event.target.value)}
                className="bg-card"
                disabled={saving}
              />
            </div>
          </div>

          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-medium">Tags</legend>
            <TagPicker value={tags} onChange={setTags} />
          </fieldset>

          {(analysis.sleep_observation !== null || sleepObservation) && (
            <div>
              <label htmlFor={sleepId} className="mb-2 block text-sm font-medium">
                Sleep observation
              </label>
              <Textarea
                id={sleepId}
                value={sleepObservation}
                maxLength={240}
                onChange={(event) => setSleepObservation(event.target.value)}
                className="min-h-20 resize-y bg-card"
                disabled={saving}
              />
            </div>
          )}

          {(analysis.activity_observation !== null || activityObservation) && (
            <div>
              <label htmlFor={activityId} className="mb-2 block text-sm font-medium">
                Activity observation
              </label>
              <Textarea
                id={activityId}
                value={activityObservation}
                maxLength={240}
                onChange={(event) => setActivityObservation(event.target.value)}
                className="min-h-20 resize-y bg-card"
                disabled={saving}
              />
            </div>
          )}

          {(analysis.gentle_reflection !== null || gentleReflection) && (
            <div>
              <label htmlFor={reflectionId} className="mb-2 block text-sm font-medium">
                Gentle reflection
              </label>
              <Textarea
                id={reflectionId}
                value={gentleReflection}
                maxLength={300}
                onChange={(event) => setGentleReflection(event.target.value)}
                className="min-h-20 resize-y bg-card"
                disabled={saving}
              />
            </div>
          )}

          <div>
            <label htmlFor={evidenceId} className="mb-2 block text-sm font-medium">
              Evidence from your words (one phrase per line)
            </label>
            <Textarea
              id={evidenceId}
              value={evidence}
              maxLength={643}
              onChange={(event) => setEvidence(event.target.value)}
              className="min-h-20 resize-y bg-card"
              disabled={saving}
            />
            <p className="mt-2 text-sm text-muted-foreground">Analysis confidence: {confidence ?? analysis.confidence}</p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleAnalyze}
            disabled={analyzing || saving || !aiAnalysisEnabled}
          >
            {analyzing ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {analyzing ? 'Analyzing...' : 'Analyze Again'}
          </Button>
        </section>
      ) : (
        <>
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
              disabled={saving || analyzing}
            />
            <Textarea
              id={noteId}
              value={note}
              maxLength={NOTE_MAX_LENGTH}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What happened today? How are you feeling? What do you want to remember?"
              className="min-h-56 resize-y bg-card p-4 text-base leading-8 md:text-base"
              disabled={saving || analyzing}
            />
            <p
              className={cn('mt-2 text-right text-sm text-muted-foreground', note.length > NOTE_MAX_LENGTH * 0.9 && 'font-medium text-foreground')}
              aria-live="polite"
            >
              {note.length} / {NOTE_MAX_LENGTH} characters
            </p>
          </div>

          {!aiAnalysisEnabled && (
            <p className="text-sm text-muted-foreground">
              Enable Gemini analysis in{' '}
              <Link href="/privacy" className="font-medium text-primary underline underline-offset-4">
                Privacy Settings
              </Link>{' '}
              before analyzing your entry.
            </p>
          )}
          {geminiConfigurationError && (
            <p role="status" className="text-sm text-destructive">
              {geminiConfigurationError}
            </p>
          )}
          {!geminiConfigurationError && geminiConfigured === false && (
            <p role="status" className="text-sm text-destructive">
              Gemini analysis is not configured on the server. Add GEMINI_API_KEY and restart the app.
            </p>
          )}
          {!geminiConfigurationError && geminiConfigured === null && (
            <p role="status" className="text-sm text-muted-foreground">
              Checking Gemini configuration…
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={handleAnalyze}
            disabled={analyzing || saving || !note.trim() || !aiAnalysisEnabled || geminiConfigured !== true}
          >
            {analyzing ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {analyzing ? 'Analyzing...' : 'Analyze with AI'}
          </Button>

          <fieldset className="min-w-0">
            <legend className="mb-3 text-sm font-medium">Tags</legend>
            <TagPicker value={tags} onChange={setTags} />
          </fieldset>
        </>
      )}

      {analysisError && (
        <p role="alert" className="text-sm text-destructive">
          {analysisError}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving || analyzing} className="h-10">
          Cancel
        </Button>
        <Button type="submit" disabled={saving || analyzing || Boolean(conflict)} className="h-10 px-5">
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? 'Saving...' : analysis ? 'Save Entry' : entry ? 'Save changes' : 'Save entry'}
        </Button>
      </div>
    </form>
  )
}

function splitCommaList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function splitLines(value: string): string[] {
  return value
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean)
}
