import { z } from 'zod'
import { NOTE_MAX_LENGTH } from '../moods'

const moodLabels = ['Very low', 'Low', 'Okay', 'Good', 'Very good'] as const

export const journalAnalysisResponseSchema = z
  .object({
    journal_title: z.string().trim().min(1).max(80),
    cleaned_journal_entry: z.string().trim().max(NOTE_MAX_LENGTH),
    suggested_mood_score: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.null()]),
    mood_label: z.enum(moodLabels).nullable(),
    emotions: z.array(z.string().trim().min(1).max(40)).max(8),
    activities: z.array(z.string().trim().min(1).max(40)).max(8),
    important_events: z.array(z.string().trim().min(1).max(160)).max(8),
    tags: z.array(z.string().trim().min(1).max(20)).max(8),
    sleep_observation: z.string().trim().max(240).nullable(),
    activity_observation: z.string().trim().max(240).nullable(),
    gentle_reflection: z.string().trim().max(300).nullable(),
    confidence: z.enum(['low', 'medium', 'high']),
    evidence: z.array(z.string().trim().min(1).max(160)).max(4),
  })
  .strict()

export const journalAnalysisSchema = journalAnalysisResponseSchema.refine(
  (analysis) =>
    analysis.suggested_mood_score === null
      ? analysis.mood_label === null
      : analysis.mood_label === moodLabels[analysis.suggested_mood_score - 1],
  { message: 'Mood label must match the suggested mood score.' },
)

export type JournalAnalysisDraft = z.infer<typeof journalAnalysisSchema>
