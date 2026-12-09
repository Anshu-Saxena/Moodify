import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthView } from '@/components/auth/auth-view'
import { PageSkeleton } from '@/components/shared/page-skeleton'

export const metadata: Metadata = { title: 'Sign in' }

export default function LoginPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading sign in" />}>
      <AuthView />
    </Suspense>
  )
}
