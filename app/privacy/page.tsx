import type { Metadata } from 'next'
import { PrivacyView } from '@/components/privacy/privacy-view'

export const metadata: Metadata = { title: 'Privacy Settings' }

export default function PrivacyPage() {
  return <PrivacyView />
}
