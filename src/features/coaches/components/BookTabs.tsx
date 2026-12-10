import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'
import { useCoaches } from '../hooks'

/** Book · Coaches tabs above the member booking pages; Coaches only when the club has coaches. */
export function BookTabs({ orgId, slug }: { orgId: string; slug: string }) {
  const coaches = useCoaches(orgId)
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
      </ul>
    </nav>
  )
}
