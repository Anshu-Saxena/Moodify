import type { Metadata } from 'next'
import { Suspense } from 'react'
import { JournalView } from '@/components/journal/journal-view'
import { PageSkeleton } from '@/components/shared/page-skeleton'

export const metadata: Metadata = { title: 'Journal' }

export default function JournalPage() {
  return (
    <Suspense fallback={<PageSkeleton label="Loading your journal" />}>
      <JournalView />
    </Suspense>
  )
}
