'use client'

import { PageHeader } from '@/components/layout/page-header'
import { useMoodNest } from '@/components/providers/moodnest-provider'
import { PageSkeleton } from '@/components/shared/page-skeleton'
import { formatLongDate, greetingFor } from '@/lib/dates'
import { CheckinForm } from './checkin-form'
import { WeekOverview } from './week-overview'

export function TodayView() {
  const { ready, todayKey, todayCheckin } = useMoodNest()

  if (!ready) return <PageSkeleton label="Loading your check-in" />

  return (
    <>
      <PageHeader title={greetingFor(new Date())} eyebrow={formatLongDate(todayKey)} />
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-14">
        <CheckinForm key={todayCheckin ? `${todayCheckin.id}-${todayCheckin.updatedAt}` : 'no-checkin'} />
        <div className="lg:sticky lg:top-12 lg:self-start">
          <WeekOverview />
        </div>
      </div>
    </>
  )
}
