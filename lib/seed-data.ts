import { addDays } from './dates'
import type { DeviceMetrics, JournalEntry, MoodValue } from './types'

interface SeedEntry {
  daysAgo: number
  mood: MoodValue
  tags: string[]
  note: string
  hour: number
}

const SEED: SeedEntry[] = [
  {
    daysAgo: 1,
    mood: 4,
    tags: ['Friends', 'Personal'],
    note: 'Cooked dinner with Maya and Priya after the lab. We ate on the floor because the table was covered in notes, and I laughed more than I have in weeks.',
    hour: 21,
  },
  {
    daysAgo: 2,
    mood: 3,
    tags: ['Study', 'Sleep'],
    note: 'Long day in the library. Got through two chapters of organic chemistry, but my focus faded after lunch. Going to try an earlier night.',
    hour: 20,
  },
  {
    daysAgo: 3,
    mood: 2,
    tags: ['Exam', 'Sleep'],
    note: 'The mock exam went worse than I expected. I slept about five hours and kept replaying the questions I skipped. Tomorrow I will only look at the topics I got wrong.',
    hour: 22,
  },
  {
    daysAgo: 4,
    mood: 2,
    tags: ['Exam', 'Study'],
    note: 'Revision felt endless today. I wrote a plan for the rest of the week on one page so it feels smaller. Not a great day, but the plan helped.',
    hour: 19,
  },
  {
    daysAgo: 5,
    mood: 4,
    tags: ['Health', 'Personal'],
    note: 'Walked to campus the long way before class. Cold air, no headphones. It reset my head more than coffee did.',
    hour: 18,
  },
  {
    daysAgo: 6,
    mood: 3,
    tags: ['Family', 'Work'],
    note: 'Called home in the morning, then worked a shift at the campus cafe. Tired legs, but the shift went quickly.',
    hour: 21,
  },
  {
    daysAgo: 8,
    mood: 5,
    tags: ['Friends', 'Personal'],
    note: 'Presented our group project and it went smoothly. Celebrated with hot chocolate afterwards. Felt proud of how steady I was.',
    hour: 20,
  },
  {
    daysAgo: 10,
    mood: 3,
    tags: ['Study'],
    note: 'Quiet study day. Nothing special happened, which was a relief.',
    hour: 19,
  },
  {
    daysAgo: 12,
    mood: 2,
    tags: ['Family', 'Health'],
    note: 'Woke up with a headache and a long email from home about money. Rested most of the day and drank more water than usual.',
    hour: 17,
  },
  {
    daysAgo: 15,
    mood: 4,
    tags: ['Sleep', 'Health'],
    note: 'Slept a full eight hours for once. Everything looked a little more manageable.',
    hour: 9,
  },
  {
    daysAgo: 19,
    mood: 3,
    tags: ['Work', 'Study'],
    note: 'Balancing the shift schedule with deadlines. I need to ask for fewer hours before exam season.',
    hour: 22,
  },
  {
    daysAgo: 24,
    mood: 5,
    tags: ['Friends', 'Family'],
    note: 'Weekend trip home. Long lunch, board games, and my sister finally beat me at chess.',
    hour: 21,
  },
  {
    daysAgo: 31,
    mood: 4,
    tags: ['Personal'],
    note: 'Started a small habit of writing three lines each night. Easier than I thought it would be.',
    hour: 22,
  },
  {
    daysAgo: 38,
    mood: 2,
    tags: ['Study', 'Exam'],
    note: 'Timetable for the exams came out and it is tighter than I hoped. Taking it one paper at a time.',
    hour: 18,
  },
]

export function buildSeedEntries(todayKey: string): JournalEntry[] {
  return SEED.map((seed, index) => {
    const date = addDays(todayKey, -seed.daysAgo)
    const [y, m, d] = date.split('-').map(Number)
    const writtenAt = new Date(y, m - 1, d, seed.hour, 10).toISOString()
    return {
      id: `seed-${index + 1}`,
      date,
      mood: seed.mood,
      tags: seed.tags,
      note: seed.note,
      source: 'checkin' as const,
      createdAt: writtenAt,
      updatedAt: writtenAt,
      sample: true,
    }
  })
}

export const DEMO_DEVICE_NAME = 'Demo wellness band'

export const DEMO_METRICS: DeviceMetrics = {
  sleepMinutes: 7 * 60 + 20,
  steps: 6420,
  activeMinutes: 38,
  restingHeartRate: 64,
  averageHeartRate: 78,
}
