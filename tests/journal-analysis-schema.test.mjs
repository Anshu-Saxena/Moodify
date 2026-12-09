import assert from 'node:assert/strict'
import test from 'node:test'
import { createJiti } from 'jiti'

const jiti = createJiti(import.meta.url)
const { journalAnalysisSchema } = await jiti.import('../lib/ai/journal-analysis.ts')
const { analyzeJournalEntry, JournalAnalysisServiceError, classifyGeminiError } = await jiti.import(
  '../lib/ai/gemini-service.ts',
)
const {
  JournalSaveError,
  getJournalSaveErrorMessage,
  getProfileUpdateErrorMessage,
  throwJournalSaveError,
} = await jiti.import('../lib/supabase/journal-errors.ts')

const examples = [
  {
    name: 'positive',
    transcript: 'I felt proud after finishing my project and had a lovely dinner with friends.',
    mood: 5,
    label: 'Very good',
  },
  {
    name: 'negative',
    transcript: 'I felt lonely and overwhelmed today. I could not focus on my work.',
    mood: 1,
    label: 'Very low',
  },
  {
    name: 'mixed',
    transcript: 'The exam went well, but I was worried about my family all evening.',
    mood: 3,
    label: 'Okay',
  },
  {
    name: 'neutral',
    transcript: 'I went to class, made lunch, and spent the afternoon reading.',
    mood: 3,
    label: 'Okay',
  },
  {
    name: 'ambiguous',
    transcript: 'It was a day. Things happened, I guess.',
    mood: null,
    label: null,
  },
]

for (const example of examples) {
  test(`analysis schema accepts ${example.name} journal response`, () => {
    const result = journalAnalysisSchema.safeParse({
      journal_title: 'A day in my words',
      cleaned_journal_entry: example.transcript,
      suggested_mood_score: example.mood,
      mood_label: example.label,
      emotions: [],
      activities: [],
      important_events: [],
      tags: [],
      sleep_observation: null,
      activity_observation: null,
      gentle_reflection: null,
      confidence: example.mood === null ? 'low' : 'medium',
      evidence: [],
    })

    assert.equal(result.success, true)
  })
}

test('analysis schema rejects mismatched mood score and label', () => {
  const result = journalAnalysisSchema.safeParse({
    journal_title: 'A day in my words',
    cleaned_journal_entry: 'I feel good.',
    suggested_mood_score: 4,
    mood_label: 'Low',
    emotions: [],
    activities: [],
    important_events: [],
    tags: [],
    sleep_observation: null,
    activity_observation: null,
    gentle_reflection: null,
    confidence: 'medium',
    evidence: [],
  })

  assert.equal(result.success, false)
})

test('check-in persistence errors explain missing Supabase migrations', () => {
  const message = getJournalSaveErrorMessage(new JournalSaveError('schema_missing'))
  assert.match(message, /migrations 001–005/)
})

test('check-in persistence classifies missing Supabase tables', () => {
  assert.throws(() => throwJournalSaveError({ code: 'PGRST205' }), {
    name: 'JournalSaveError',
    reason: 'schema_missing',
  })
})

test('AI privacy setting errors explain missing profile migrations', () => {
  assert.match(
    getProfileUpdateErrorMessage(new JournalSaveError('schema_missing')),
    /migrations 001–005/,
  )
})

test('Gemini service fails closed when the server key is missing', async () => {
  const originalKey = process.env.GEMINI_API_KEY
  delete process.env.GEMINI_API_KEY
  try {
    await assert.rejects(
      analyzeJournalEntry({
        transcript: 'I went for a walk.',
        date: '2026-12-09',
        wellnessData: null,
      }),
      (error) => error instanceof JournalAnalysisServiceError && error.code === 'missing_api_key',
    )
  } finally {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY
    } else {
      process.env.GEMINI_API_KEY = originalKey
    }
  }
})

test('Gemini service safely classifies provider and transport failures', async (t) => {
  const cases = [
    ['invalid credentials', { status: 403 }, 'invalid_api_key'],
    ['provider rate limit', { status: 429 }, 'rate_limited'],
    ['provider failure', { status: 500 }, 'provider'],
    ['network failure', new TypeError('mock network failure'), 'network'],
    ['timeout', Object.assign(new Error('mock timeout'), { name: 'TimeoutError' }), 'timeout'],
  ]

  for (const [name, error, code] of cases) {
    await t.test(name, async () => {
      assert.equal(classifyGeminiError(error), code)
    })
  }
})
