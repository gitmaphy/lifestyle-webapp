import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { useFeed } from '@/features/feed/hooks'
import { useSessions } from '@/features/sessions/hooks'
import { useCoaches } from '../hooks'

/**
 * Book · Coaches · Open plays · Feed tabs above the member booking pages. Coaches shows only when the
 * club has coaches, Open plays only when something is scheduled, Feed only when there are posts.
 */
export function BookTabs({ orgId, slug, today }: { orgId: string; slug: string; today: string }) {
  const coaches = useCoaches(orgId)
  const sessions = useSessions(orgId, today)
  const hasSessions = (sessions.data ?? []).some((s) => !s.cancelled)
  const feed = useFeed(orgId)
  const hasPosts = (feed.data ?? []).length > 0
  const hasCoaches = (coaches.data ?? []).some((c) => c.active)
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn(
      '-mb-px inline-flex min-h-11 items-center border-b-2 px-1',
      isActive
        ? 'border-primary font-semibold text-foreground'
        : 'border-transparent text-muted-foreground hover:text-foreground',
    )
  return (
    <nav aria-label="Booking" className="border-b border-border">
      <ul className="flex gap-6">
        <li>
          <NavLink to={`/c/${slug}/book`} end className={tab}>
            Book
          </NavLink>
        </li>
        {hasCoaches ? (
          <li>
            <NavLink to={`/c/${slug}/coaches`} className={tab}>
              Coaches
            </NavLink>
          </li>
        ) : null}
        {hasSessions ? (
          <li>
            <NavLink to={`/c/${slug}/open-plays`} className={tab}>
              Open plays
            </NavLink>
          </li>
        ) : null}
        {hasPosts ? (
          <li>
            <NavLink to={`/c/${slug}/feed`} className={tab}>
              Feed
            </NavLink>
          </li>
        ) : null}
      </ul>
    </nav>
  )
}
