'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogIn } from 'lucide-react'
import { toast } from 'sonner'
import { OnboardingDialog } from '@/components/onboarding/onboarding-dialog'
import { cn } from '@/lib/utils'
import { Wordmark } from './wordmark'
import { NAV_ITEMS } from './nav-items'

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href)
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-card/60 px-4 py-6 lg:flex">
        <Link href="/" className="rounded-md px-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="mt-10 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                  active && 'bg-secondary text-foreground hover:bg-secondary',
                )}
              >
                {active && <span aria-hidden className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-sage" />}
                <item.icon className="size-[18px]" aria-hidden />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="mt-auto border-t pt-4">
          <div className="flex items-center gap-3 px-2">
            <span
              aria-hidden
              className="flex size-9 items-center justify-center rounded-full bg-secondary font-serif text-sm font-medium"
            >
              G
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">Guest</p>
              <p className="truncate text-sm text-muted-foreground">Demo mode, no account</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              toast.info('Sign-in is not connected yet', {
                description: 'Accounts will be added when authentication is connected to the backend.',
              })
            }
            className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogIn className="size-4" aria-hidden />
            Sign in
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between border-b bg-background/95 px-5 py-3 lg:hidden">
          <Link href="/" className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Wordmark />
          </Link>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-sm text-secondary-foreground">Demo mode</span>
        </header>

        <main id="main" className="mx-auto w-full max-w-5xl px-5 pt-8 pb-28 sm:px-8 lg:px-12 lg:pt-12 lg:pb-16">
          {children}
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-6">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-sm text-muted-foreground outline-none focus-visible:bg-muted',
                    active && 'font-medium text-foreground',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                      active && 'bg-secondary',
                    )}
                  >
                    <item.icon className="size-5" aria-hidden />
                  </span>
                  {item.shortLabel}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <OnboardingDialog />
    </div>
  )
}
