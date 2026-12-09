import type { Metadata } from 'next'
import { WearableView } from '@/components/wearable/wearable-view'

export const metadata: Metadata = { title: 'Wearable Sync' }

export default function WearablePage() {
  return <WearableView />
}
