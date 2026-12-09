import { formatLongDate } from './dates'
import { getMood } from './moods'
import type { JournalEntry } from './types'

function escapeCsvCell(value: string): string {
  const escaped = value.replaceAll('"', '""')
  if (/[",\r\n]/.test(escaped)) {
    return `"${escaped}"`
  }
  return escaped
}

export function entriesToCsv(entries: JournalEntry[]): string {
  const header = ['Date', 'Mood Value', 'Mood Label', 'Tags', 'Source', 'Note']
  const rows = entries.map((entry) => {
    const mood = getMood(entry.mood)
    return [
      entry.date,
      String(entry.mood),
      mood.label,
      entry.tags.join('; '),
      entry.source,
      entry.note,
    ]
      .map(escapeCsvCell)
      .join(',')
  })
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}`
}

export function entriesToPlainText(entries: JournalEntry[]): string {
  const lines = [
    'MOODIFY Journal Export',
    `Total entries: ${entries.length}`,
    '----------------------------------------',
  ]

  for (const entry of entries) {
    const mood = getMood(entry.mood)
    lines.push(
      '',
      `${entry.date} (${formatLongDate(entry.date)})`,
      `Mood: ${mood.emoji} ${mood.label} (${entry.mood}/5)`,
      `Tags: ${entry.tags.length > 0 ? entry.tags.join(', ') : 'None'}`,
      `Note: ${entry.note.trim() ? entry.note.trim() : '(No note recorded)'}`,
      '----------------------------------------',
    )
  }

  return lines.join('\n')
}

export function downloadExportFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export type ExportFormat = 'csv' | 'txt'

export function exportJournal(entries: JournalEntry[], dateKey: string, format: ExportFormat): boolean {
  if (entries.length === 0) return false
  if (format === 'csv') {
    downloadExportFile(entriesToCsv(entries), `moodify-journal-${dateKey}.csv`, 'text/csv;charset=utf-8')
  } else {
    downloadExportFile(entriesToPlainText(entries), `moodify-journal-${dateKey}.txt`, 'text/plain;charset=utf-8')
  }
  return true
}
