import {
  BadgeCheck,
  CalendarDays,
  ClipboardList,
  DatabaseBackup,
  Receipt,
  Building2,
  Dumbbell,
  Home,
  LandPlot,
  LayoutDashboard,
  Settings,
  User,
  Users,
  type LucideIcon,
  ScanLine,
  GraduationCap,
  UsersRound,
  Megaphone,
  ChartColumn,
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
    { to: '/admin/subscriptions', label: 'Subscriptions', icon: Receipt },
    { to: '/admin/backups', label: 'Backups', icon: DatabaseBackup },
  ]
}

/** Icon per facility type; new types get the generic court icon until they have their own. */
export function facilityIcon(key: string): LucideIcon {
  return key === 'gym' ? Dumbbell : LandPlot
}

/**
 * Company console nav. Each enabled feature gets its own entry, and disabled features never
 * appear (ADR-005). `base` is `/app/:slug` (or the support view path); `featureName` turns a
 * facility type key into its display name.
 */
export function consoleNav(
  base: string,
  enabledFeatures: readonly string[],
  featureName: (key: string) => string = (key) => key,
  /** Reports are for owners and admins (and support visits). */
  showReports = true,
): NavItem[] {
  const items: NavItem[] = [{ to: base, label: 'Dashboard', icon: LayoutDashboard, end: true }]
  if (enabledFeatures.length > 0) {
    items.push({ to: `${base}/bookings`, label: 'Bookings', icon: CalendarDays })
    items.push({ to: `${base}/coaches`, label: 'Coaches', icon: GraduationCap })
    items.push({ to: `${base}/sessions`, label: 'Classes & open plays', icon: UsersRound })
    items.push({ to: `${base}/feed`, label: 'Feed', icon: Megaphone })
    if (enabledFeatures.includes('gym')) {
      items.push({ to: `${base}/check-in`, label: 'Check-in', icon: ScanLine })
    }
    for (const key of enabledFeatures) {
      items.push({
        to: `${base}/facilities/${key}`,
        label: featureName(key),
        icon: facilityIcon(key),
      })
    }
  }
  if (showReports) items.push({ to: `${base}/reports`, label: 'Reports', icon: ChartColumn })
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
    { to: `${base}/membership`, label: 'Membership', icon: BadgeCheck },
    { to: `${base}/profile`, label: 'Profile', icon: User },
  )
  return items
}
