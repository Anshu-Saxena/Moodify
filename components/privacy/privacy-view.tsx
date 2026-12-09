'use client'

import { useState } from 'react'
import { Download, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { exportJournal, type ExportFormat } from '@/lib/export'
import { getProfileUpdateErrorMessage } from '@/lib/supabase/journal-errors'
import type { ReminderSettings } from '@/lib/types'

export function PrivacyView() {
  const { ready, reminders } = useMoodNest()
  if (!ready) return <PageSkeleton label="Loading privacy settings" />

  return (
    <>
      <PageHeader
        title="Privacy Settings"
        description="You decide what is kept, what is shared and when you are reminded."
      />
      <div className="max-w-2xl space-y-12">
        <DataNotice />
        <AIAnalysisPrivacySection />
        <ExportJournalSection />
        <ReminderCard key={`${reminders.enabled}-${reminders.time}`} reminders={reminders} />
        <DangerZone />
      </div>
    </>
  )
}

function AIAnalysisPrivacySection() {
  const { isSupabaseMode, authUser, aiAnalysisEnabled, setAiAnalysisEnabled } = useMoodNest()
  const [saving, setSaving] = useState(false)

  async function handleChange(enabled: boolean) {
    setSaving(true)
    try {
      await setAiAnalysisEnabled(enabled)
      toast.success(enabled ? 'Gemini analysis enabled' : 'Gemini analysis disabled', {
        description: enabled
          ? 'You can turn it off here at any time.'
          : 'Journal entries will no longer be sent for AI analysis.',
      })
    } catch (error) {
      toast.error('We could not save your AI privacy setting', {
        description: getProfileUpdateErrorMessage(error),
      })
    } finally {
      setSaving(false)
    }
  }

  const canManage = isSupabaseMode && authUser !== null

  return (
    <section aria-labelledby="ai-privacy-heading">
      <h2 id="ai-privacy-heading" className="text-2xl font-medium">
        Gemini journal analysis
      </h2>
      <div className="mt-4 space-y-4 rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p id="ai-analysis-setting-label" className="font-medium">
              Allow analysis when I choose it
            </p>
            <p className="text-sm text-muted-foreground">
              This is off until you enable it. You can turn it off at any time.
            </p>
          </div>
          <Switch
            checked={aiAnalysisEnabled}
            onCheckedChange={(enabled) => void handleChange(enabled)}
            aria-labelledby="ai-analysis-setting-label"
            disabled={!canManage || saving}
          />
        </div>

        <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>
            When enabled, clicking Analyze sends the journal transcript and selected date to Google Gemini. MOODIFY also sends
            only your currently approved imported health summary for that date (sleep, steps, activity, and heart-rate
            averages, when available). No analysis runs automatically, and entries are saved only after you confirm.
          </p>
          <p>
            Google&apos;s data practices depend on billing status. Unpaid Gemini API services may use prompts and
            responses to improve products and may allow human reviewers to process them; Google says not to submit
            sensitive or personal information to those services. Use this feature for personal wellness data only with
            a paid API project and active billing, and review Google&apos;s current terms first.{' '}
            <a
              href="https://ai.google.dev/gemini-api/terms"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary underline underline-offset-4"
            >
              Gemini API terms and data use
            </a>
            .
          </p>
        </div>

        {!canManage && (
          <p className="text-sm text-muted-foreground">
            Sign in to your MOODIFY account to save this privacy setting and use Gemini analysis.
          </p>
        )}
        {canManage && !aiAnalysisEnabled && (
          <p className="text-sm text-muted-foreground">Enable this setting before sending an entry for analysis.</p>
        )}
      </div>
    </section>
  )
}

function DataNotice() {
  const { entries, device, isSupabaseMode, authUser, reopenOnboarding } = useMoodNest()
  return (
    <section aria-labelledby="data-heading">
      <h2 id="data-heading" className="text-2xl font-medium">
        Where your data lives
      </h2>
      <p className="mt-2 text-pretty leading-relaxed text-muted-foreground">
        {isSupabaseMode && authUser
          ? `Your ${entries.length} ${entries.length === 1 ? 'entry is' : 'entries are'} stored privately in your MOODIFY account (${authUser.email}).`
          : `This is a demo. Your ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} are held in this browser tab only. Nothing is sent to a server, and refreshing the page restores the sample data.`}
        {device.status === 'disconnected'
          ? ' No device is connected.'
          : ' The demo device shares sample values only.'}
      </p>
      <Button type="button" variant="outline" size="sm" className="mt-4" onClick={reopenOnboarding}>
        View welcome guide
      </Button>
    </section>
  )
}

function ExportJournalSection() {
  const { entries, todayKey } = useMoodNest()
  const isEmpty = entries.length === 0

  function handleExport(format: ExportFormat) {
    if (!exportJournal(entries, todayKey, format)) {
      toast.info('Nothing to export yet', { description: 'Save at least one journal entry first.' })
      return
    }
    toast.success(format === 'csv' ? 'Journal exported as CSV' : 'Journal exported as plain text', {
      description: `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} included.`,
    })
  }

  return (
    <section aria-labelledby="export-heading">
      <h2 id="export-heading" className="text-2xl font-medium">
        Export your journal
      </h2>
      <p className="mt-2 text-pretty leading-relaxed text-muted-foreground">
        Download a copy of your recorded dates, moods, tags, and journal notes.
      </p>
      <div className="mt-4 rounded-xl border bg-card p-5">
        {isEmpty ? (
          <p className="text-sm text-muted-foreground">
            Your journal is currently empty. Add at least one check-in or journal entry to export it.
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Ready to export {entries.length} {entries.length === 1 ? 'entry' : 'entries'} from your journal.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button type="button" variant="outline" disabled={isEmpty} onClick={() => handleExport('csv')}>
            <Download aria-hidden />
            Export as CSV
          </Button>
          <Button type="button" variant="outline" disabled={isEmpty} onClick={() => handleExport('txt')}>
            <Download aria-hidden />
            Export as Text (.txt)
          </Button>
        </div>
      </div>
    </section>
  )
}

function ReminderCard({ reminders }: { reminders: ReminderSettings }) {
  const { saveReminders } = useMoodNest()
  const [enabled, setEnabled] = useState(reminders.enabled)
  const [time, setTime] = useState(reminders.time)
  const [saving, setSaving] = useState(false)
  const dirty = enabled !== reminders.enabled || time !== reminders.time

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    try {
      await saveReminders({ enabled, time })
      toast.success('Reminder settings saved', {
        description: enabled ? `Daily reminder at ${time}. Reminders are not delivered in this demo.` : 'Reminders are off.',
      })
    } catch {
      toast.error('We could not save your settings', { description: 'Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby="reminder-heading">
      <h2 id="reminder-heading" className="text-2xl font-medium">
        Daily reminder
      </h2>
      <form onSubmit={handleSubmit} className="mt-4 space-y-5 rounded-xl border bg-card p-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p id="reminder-switch-label" className="font-medium">
              Remind me to check in
            </p>
            <p className="text-sm text-muted-foreground">A gentle nudge once a day, never more.</p>
          </div>
          <Switch checked={enabled} onCheckedChange={setEnabled} aria-labelledby="reminder-switch-label" />
        </div>

        <div className="space-y-2">
          <label htmlFor="reminder-time" className="text-sm font-medium">
            Reminder time
          </label>
          <Input
            id="reminder-time"
            type="time"
            value={time}
            disabled={!enabled}
            required
            onChange={(e) => setTime(e.target.value)}
            className="h-10 w-40"
          />
        </div>

        <Button type="submit" disabled={saving || !dirty || !time}>
          {saving && <Loader2 className="animate-spin" aria-hidden />}
          {saving ? 'Saving...' : 'Save settings'}
        </Button>
      </form>
    </section>
  )
}

function DangerZone() {
  const { entries, deleteAllEntries, resetDemo } = useMoodNest()
  const [confirm, setConfirm] = useState<'entries' | 'reset' | null>(null)

  return (
    <section aria-labelledby="delete-heading">
      <h2 id="delete-heading" className="text-2xl font-medium">
        Delete your data
      </h2>
      <p className="mt-2 mb-4 text-muted-foreground">These actions apply to the demo data in this tab.</p>

      <ul className="divide-y rounded-xl border bg-card">
        <li className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">Delete all journal entries</p>
            <p className="text-sm text-muted-foreground">Removes all {entries.length} entries. Settings stay as they are.</p>
          </div>
          <Button type="button" variant="destructive" disabled={entries.length === 0} onClick={() => setConfirm('entries')}>
            <Trash2 aria-hidden />
            Delete entries
          </Button>
        </li>
        <li className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">Reset the demo</p>
            <p className="text-sm text-muted-foreground">Restores sample entries, disconnects the device and resets reminders.</p>
          </div>
          <Button type="button" variant="outline" onClick={() => setConfirm('reset')}>
            Reset demo
          </Button>
        </li>
      </ul>

      <ConfirmDialog
        open={confirm === 'entries'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Delete all journal entries?"
        description="Every entry in this demo session will be removed. This cannot be undone."
        confirmLabel="Delete all entries"
        requirePhrase="delete"
        onConfirm={() => {
          deleteAllEntries()
          toast.success('All entries deleted')
        }}
      />
      <ConfirmDialog
        open={confirm === 'reset'}
        onOpenChange={(open) => !open && setConfirm(null)}
        title="Reset the demo?"
        description="Your changes in this session will be replaced with the original sample data."
        confirmLabel="Reset demo"
        destructive={false}
        onConfirm={() => {
          resetDemo()
          toast.success('Demo reset')
        }}
      />
    </section>
  )
}
