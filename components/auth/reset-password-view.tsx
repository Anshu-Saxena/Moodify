'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Wordmark } from '@/components/layout/wordmark'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'

const MIN_PASSWORD_LENGTH = 6

export function ResetPasswordView() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const passwordId = useId()
  const confirmId = useId()

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    const supabase = createClient()
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }

    setSubmitting(true)
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(updateError.message)
        return
      }
      toast.success('Password updated', { description: 'You are now signed in with your new password.' })
      router.replace('/')
      router.refresh()
    } catch {
      setError('Could not update your password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] w-full max-w-md flex-col justify-center py-8">
      <div className="mb-8">
        <Wordmark />
      </div>

      <div className="rounded-xl border bg-card p-6 sm:p-7">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <h1 className="font-serif text-2xl font-medium">Choose a new password</h1>
            <p className="mt-1 text-sm text-muted-foreground">Enter a new password for your MOODIFY account.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor={passwordId}>New password</Label>
            <Input
              id={passwordId}
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="h-10 bg-background"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={confirmId}>Confirm new password</Label>
            <Input
              id={confirmId}
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="h-10 bg-background"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button type="submit" disabled={submitting} className="h-10 w-full">
            {submitting && <Loader2 className="animate-spin" aria-hidden />}
            {submitting ? 'Updating...' : 'Update password'}
          </Button>
        </form>
      </div>
    </div>
  )
}
