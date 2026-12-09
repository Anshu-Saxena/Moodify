import { Cloud, CloudRain, CloudSun, Sun, Sunrise, type LucideIcon } from 'lucide-react'
import type { MoodValue } from './types'

export interface MoodOption {
  value: MoodValue
  label: string
  emoji: string
  icon: LucideIcon
  /** Hex used by charts, where CSS variables are awkward */
  color: string
}

export const MOODS: MoodOption[] = [
  { value: 1, label: 'Very low', emoji: '😔', icon: CloudRain, color: '#7f93ad' },
  { value: 2, label: 'Low', emoji: '😕', icon: Cloud, color: '#a9b9c9' },
  { value: 3, label: 'Okay', emoji: '😐', icon: CloudSun, color: '#d3cdb5' },
  { value: 4, label: 'Good', emoji: '🙂', icon: Sun, color: '#a8bfa8' },
  { value: 5, label: 'Very good', emoji: '😄', icon: Sunrise, color: '#6f9275' },
]

export function getMood(value: MoodValue): MoodOption {
  return MOODS[value - 1]
}

export function nearestMood(average: number): MoodOption {
  const rounded = Math.min(5, Math.max(1, Math.round(average))) as MoodValue
  return getMood(rounded)
}

export const DEFAULT_TAGS = [
  'Study',
  'Exam',
  'Friends',
  'Family',
  'Health',
  'Sleep',
  'Work',
  'Personal',
  'Travel',
  'Other',
]

export type MoodCategoryKey = 'lower' | 'neutral' | 'brighter'

export const MOOD_CATEGORIES: { key: MoodCategoryKey; label: string; values: MoodValue[] }[] = [
  { key: 'lower', label: 'Lower days (1-2)', values: [1, 2] },
  { key: 'neutral', label: 'Steady days (3)', values: [3] },
  { key: 'brighter', label: 'Brighter days (4-5)', values: [4, 5] },
]

export const NOTE_MAX_LENGTH = 1000
export const TAG_MAX_LENGTH = 20
export const MAX_TAGS_PER_ENTRY = 8

export interface MoodReflectionPrompt {
  question: string
  helper: string
}

export const MOOD_REFLECTION_PROMPTS: Record<MoodValue, MoodReflectionPrompt> = {
  1: {
    question: 'What feels heaviest right now?',
    helper: "You don't have to fix anything. Naming it—or skipping this—is enough.",
  },
  2: {
    question: "What's been taking up your energy today?",
    helper: 'Even a few words are plenty, or feel free to skip and just save your check-in.',
  },
  3: {
    question: 'What stood out most about today, big or small?',
    helper: 'Optional—write a line if something comes to mind.',
  },
  4: {
    question: 'What brought a bit of ease or steadiness to your day?',
    helper: "Optional—jot down a moment you'd like to remember.",
  },
  5: {
    question: 'What felt good today that you want to hold onto?',
    helper: 'Optional—share as much or as little as you like.',
  },
}

export function getMoodReflectionPrompt(value: MoodValue): MoodReflectionPrompt {
  return MOOD_REFLECTION_PROMPTS[value]
}
