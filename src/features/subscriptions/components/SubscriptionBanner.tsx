import { AlertTriangle, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { dueState, formatDay } from '../format'
import { useMySubscription } from '../hooks'

/**
 * Club console banner for owners and admins: shows from 7 days before the platform payment is
 * due. Nothing for other roles (the database returns no row for them either).
 */
export function SubscriptionBanner({ orgId, enabled }: { orgId: string; enabled: boolean }) {
  const sub = useMySubscription(orgId, enabled)
  const data = sub.data
  if (!enabled || !data?.planName || data.paidUntil === null) return null
  const state = dueState(data.daysLeft)
  if (state === 'ok' || state === 'none') return null
  const overdue = state === 'overdue'
  const days = data.daysLeft ?? 0
  const message = overdue
    ? `Your ${data.planName} subscription was due on ${formatDay(data.paidUntil)}. Please pay the platform to keep the club open.`
    : state === 'today'
      ? `Your ${data.planName} subscription is due today.`
      : `Your ${data.planName} subscription is due in ${String(days)} ${days === 1 ? 'day' : 'days'}, on ${formatDay(data.paidUntil)}.`
  const Icon = overdue ? AlertTriangle : Clock
  return (
    <div
      role="status"
      className={cn(
        'flex items-start gap-2 border-b px-4 py-3 text-sm sm:px-6',
        overdue
          ? 'border-danger/30 bg-danger-soft text-danger'
          : 'border-warning/30 bg-warning-soft text-warning',
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <p>{message}</p>
    </div>
  )
}
