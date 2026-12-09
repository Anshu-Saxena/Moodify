import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Fraunces } from 'next/font/google'
import { AppShell } from '@/components/layout/app-shell'
import { MoodNestProvider } from '@/components/providers/moodnest-provider'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const dmSans = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans' })
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces' })

export const metadata: Metadata = {
  title: {
    default: 'MOODIFY - Mood and Wellness Journal',
    template: '%s | MOODIFY',
  },
  description:
    'A private daily journal for recording your mood, adding tags, and reflecting on your week. Frontend prototype with demo data.',
  generator: 'v0.app',
}

export const viewport: Viewport = {
  themeColor: '#F7F6F0',
  colorScheme: 'light',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${dmSans.variable} ${fraunces.variable} bg-background`}>
      <body className="font-sans antialiased">
        <MoodNestProvider>
          <AppShell>{children}</AppShell>
          <Toaster theme="light" position="top-center" />
        </MoodNestProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
