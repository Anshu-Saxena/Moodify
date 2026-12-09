import { BookOpen, CalendarDays, ChartNoAxesColumn, PenLine, ShieldCheck, Watch, type LucideIcon } from 'lucide-react'

export interface NavItem {
  href: string
  label: string
  shortLabel: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Today Check-in', shortLabel: 'Today', icon: PenLine },
  { href: '/journal', label: 'Journal', shortLabel: 'Journal', icon: BookOpen },
  { href: '/calendar', label: 'Calendar', shortLabel: 'Month', icon: CalendarDays },
  { href: '/trends', label: 'Trends', shortLabel: 'Trends', icon: ChartNoAxesColumn },
  { href: '/wearable', label: 'Wearable Sync', shortLabel: 'Sync', icon: Watch },
  { href: '/privacy', label: 'Privacy Settings', shortLabel: 'Privacy', icon: ShieldCheck },
]
