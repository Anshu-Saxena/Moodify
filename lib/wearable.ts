import type { DeviceMetrics, DeviceState, MetricKey } from './types'

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  const hourPart = `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  if (minutes === 0) return hourPart
  return `${hourPart} and ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

export function formatDurationShort(totalMinutes: number): string {
  return `${Math.floor(totalMinutes / 60)}h ${String(totalMinutes % 60).padStart(2, '0')}m`
}

export interface JournalDraft {
  text: string
  question: string
}

/** Describes only what the device recorded. It never infers how the person felt. */
export function generateDraft(metrics: DeviceMetrics, permissions: DeviceState['permissions']): JournalDraft {
  const sentences: string[] = []

  const sleepAndSteps: string[] = []
  if (permissions.sleep) sleepAndSteps.push(`${formatDuration(metrics.sleepMinutes)} of sleep`)
  if (permissions.steps) sleepAndSteps.push(`${metrics.steps.toLocaleString('en-GB')} steps`)
  if (sleepAndSteps.length) {
    sentences.push(`Your device recorded ${sleepAndSteps.join(' and ')} today.`)
  }

  if (permissions.activity) {
    sentences.push(`It logged ${metrics.activeMinutes} active minutes.`)
  }
  if (permissions.heartRate) {
    sentences.push(
      `Your heart-rate summary shows a resting rate of ${metrics.restingHeartRate} bpm and an average of ${metrics.averageHeartRate} bpm.`,
    )
  }

  if (sentences.length === 0) {
    sentences.push('No device metrics are shared with MOODIFY right now.')
  }

  sentences.push('A device cannot know how you felt, so add your own words below.')

  return {
    text: sentences.join(' '),
    question: permissions.sleep
      ? 'How did that amount of sleep feel when you got through the day?'
      : 'What is one thing from today you would like to remember?',
  }
}

export const METRIC_LABELS: Record<MetricKey, { label: string; description: string }> = {
  sleep: { label: 'Sleep duration', description: 'Total time asleep for the night' },
  steps: { label: 'Step count', description: 'Daily total' },
  activity: { label: 'Activity minutes', description: 'Minutes of moderate movement' },
  heartRate: { label: 'Heart-rate summary', description: 'Resting and average rate only, no live readings' },
}
