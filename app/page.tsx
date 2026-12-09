import type { Metadata } from 'next'
import { TodayView } from '@/components/today/today-view'

export const metadata: Metadata = { title: 'Today Check-in' }

export default function TodayPage() {
  return <TodayView />
}
