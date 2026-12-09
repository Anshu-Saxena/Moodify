'use client'

import { useId, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2, MailCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Wordmark } from '@/components/layout/wordmark'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createClient } from '@/lib/supabase/client'
import { getSupabaseConfigStatus } from '@/lib/supabase/env'
import { cn } from '@/lib/utils'

type AuthMode = 'login' | 'register' | 'forgot'

const MIN_PASSWORD_LENGTH = 6

function safeRedirectTarget(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/'
  return raw
}

export function AuthView() {
  const router = useRouter()
  const params = useSearchParams()
  const nextPath = safeRedirectTarget(params.get('next'))
  const urlError = params.get('error')

  const [mode, setMode] = useState<AuthMode>('login')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState<string | null>(() => {
    if (urlError === 'auth_callback_failed') return 'Sign-in link could not be verified. Please try again.'
    if (urlError === 'verification_failed') return 'Email verification link expired or invalid. Please try again.'
    return null
  })
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null)
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null)

  const nameId = useId()
  const emailId = useId()
  const passwordId = useId()
  const confirmId = useId()

  const configStatus = getSupabaseConfigStatus()
  const configured = configStatus.configured

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode)
    setError(null)
    setVerificationEmail(null)
    setResetSentEmail(null)
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Enter a valid email address.')
      return
    }

    const supabase = createClient()
    if (!supabase) {
      setError('Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.')
      return
    }

    if (mode === 'forgot') {
      setSubmitting(true)
      try {
        const origin = window.location.origin
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        })
        if (resetError) {
          setError(resetError.message)
          return
        }
        setResetSentEmail(trimmedEmail)
        toast.success('Reset link sent', { description: `Check ${trimmedEmail} for instructions.` })
      } catch {
        setError('Could not send the password reset email. Please try again.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }

    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        if (signInError) {
          setError(signInError.message)
          return
        }
        toast.success('Welcome back')
        window.location.assign(nextPath)
        return
      }

      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      const origin = window.location.origin
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback`,
          data: {
            display_name: displayName.trim(),
            timezone,
          },
        },
      })

      if (signUpError) {
        setError(signUpError.message)
        return
      }

      if (data.session) {
        toast.success('Account created')
        window.location.assign(nextPath)
      } else {
        setVerificationEmail(trimmedEmail)
        toast.success('Account created', { description: 'Please verify your email to finish signing in.' })
      }
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleResendVerification() {
    if (!verificationEmail) return
    const supabase = createClient()
    if (!supabase) return

    setResending(true)
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: verificationEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (resendError) {
        toast.error('Could not resend verification email', { description: resendError.message })
      } else {
        toast.success('Verification email sent', { description: `Sent to ${verificationEmail}.` })
      }
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] w-full max-w-md flex-col justify-center py-8">
      <div className="mb-8">
        <Wordmark />
        <p className="mt-2 text-sm text-muted-foreground">A calm, private space for your daily mood and reflections.</p>
      </div>

      {!configured && (
        <div role="status" className="mb-6 rounded-xl border bg-secondary/60 p-4 text-sm leading-relaxed">
          <p className="font-medium text-foreground">Supabase credentials not configured yet</p>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            <li>
              <code className="rounded bg-card px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_URL</code>:{' '}
              <span className="font-medium text-foreground">{configStatus.hasUrl ? 'Present' : 'Missing'}</span>
            </li>
            <li>
              <code className="rounded bg-card px-1 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>:{' '}
              <span className="font-medium text-foreground">{configStatus.hasAnonKey ? 'Present' : 'Missing'}</span>
            </li>
          </ul>
          <p className="mt-2 text-muted-foreground">
            Place <code className="rounded bg-card px-1 py-0.5 text-xs">.env.local</code> beside{' '}
            <code className="rounded bg-card px-1 py-0.5 text-xs">package.json</code> and restart (or rebuild) the
            Next.js server.
          </p>
        </div>
      )}

      <div className="rounded-xl border bg-card p-6 sm:p-7">
        {mode !== 'forgot' && (
          <div role="tablist" aria-label="Account action" className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={cn(
                'min-h-9 rounded-md text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                mode === 'login' ? 'bg-card text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={cn(
                'min-h-9 rounded-md text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                mode === 'register' ? 'bg-card text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              Create account
            </button>
          </div>
        )}

        {verificationEmail ? (
          <div className="space-y-4">
            <div className="flex size-10 items-center justify-center rounded-lg bg-secondary text-foreground">
              <MailCheck className="size-5" aria-hidden />
            </div>
            <h1 className="font-serif text-2xl font-medium">Check your email</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              We sent a confirmation link to <span className="font-medium text-foreground">{verificationEmail}</span>. Open
              the link to verify your account, then sign in.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="button" variant="outline" onClick={handleResendVerification} disabled={resending}>
                {resending && <Loader2 className="animate-spin" aria-hidden />}
                Resend email
              </Button>
              <Button type="button" onClick={() => switchMode('login')}>
                Back to sign in
              </Button>
            </div>
          </div>
        ) : resetSentEmail ? (
          <div className="space-y-4">
            <div className="flex size-10 items-center justify-center rounded-lg bg-secondary text-foreground">
              <MailCheck className="size-5" aria-hidden />
            </div>
            <h1 className="font-serif text-2xl font-medium">Reset link sent</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              If an account exists for <span className="font-medium text-foreground">{resetSentEmail}</span>, you will
              receive a password reset link shortly.
            </p>
            <Button type="button" onClick={() => switchMode('login')}>
              Back to sign in
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <h1 className="font-serif text-2xl font-medium">
                {mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Create your journal' : 'Reset password'}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === 'login'
                  ? 'Sign in to access your private mood journal.'
                  : mode === 'register'
                    ? 'Start keeping track of your daily moods and reflections.'
                    : 'Enter your email and we will send you a reset link.'}
              </p>
            </div>

            {mode === 'register' && (
              <div className="space-y-2">
                <Label htmlFor={nameId}>Name (optional)</Label>
                <Input
                  id={nameId}
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How should we greet you?"
                  className="h-10 bg-background"
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor={emailId}>Email</Label>
              <Input
                id={emailId}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 bg-background"
              />
            </div>

            {mode !== 'forgot' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor={passwordId}>Password</Label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <Input
                  id={passwordId}
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                  className="h-10 bg-background"
                />
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-2">
                <Label htmlFor={confirmId}>Confirm password</Label>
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
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <Button type="submit" disabled={submitting} className="h-10 w-full">
              {submitting && <Loader2 className="animate-spin" aria-hidden />}
              {mode === 'login'
                ? submitting
                  ? 'Signing in...'
                  : 'Sign in'
                : mode === 'register'
                  ? submitting
                    ? 'Creating account...'
                    : 'Create account'
                  : submitting
                    ? 'Sending link...'
                    : 'Send reset link'}
            </Button>

            {mode === 'forgot' && (
              <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode('login')}>
                Back to sign in
              </Button>
            )}
          </form>
        )}
      </div>
    </div>
  )
}
