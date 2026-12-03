import {
  CalendarDays,
  ClipboardList,
  Building2,
  Home,
  LayoutDashboard,
  Settings,
  User,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  to: string
  label: string
  icon: LucideIcon
  /** Match only the exact path (for area home pages). */
  end?: boolean
}

export function adminNav(): NavItem[] {
  return [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/companies', label: 'Companies', icon: Building2 },
    { to: '/admin/audit-log', label: 'Audit log', icon: ClipboardList },
  ]
}

/** Company console nav. Feature pages appear only when the club has a feature enabled (ADR-005). */
export function consoleNav(slug: string, enabledFeatures: readonly string[]): NavItem[] {
  const base = `/app/${slug}`
  const items: NavItem[] = [{ to: base, label: 'Dashboard', icon: LayoutDashboard, end: true }]
  if (enabledFeatures.length > 0) {
    items.push(
      { to: `${base}/bookings`, label: 'Bookings', icon: CalendarDays },
      { to: `${base}/facilities`, label: 'Facilities', icon: Warehouse },
    )
  }
  items.push(
    { to: `${base}/members`, label: 'Members', icon: Users },
    { to: `${base}/settings`, label: 'Settings', icon: Settings },
  )
  return items
}

export function memberNav(slug: string, enabledFeatures: readonly string[]): NavItem[] {
  const base = `/c/${slug}`
  const items: NavItem[] = [{ to: base, label: 'Home', icon: Home, end: true }]
  if (enabledFeatures.length > 0) {
    items.push({ to: `${base}/book`, label: 'Book', icon: CalendarDays })
  }
  items.push(
    { to: `${base}/bookings`, label: 'My bookings', icon: ClipboardList },
    { to: `${base}/profile`, label: 'Profile', icon: User },
  )
  return items
}
