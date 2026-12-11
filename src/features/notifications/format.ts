import { format, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { formatSlotLabel } from '@/lib/slots'
import type { AppNotification } from './api'

/**
 * Notification wording. Only the member's own court and time — never other people, prices or
 * contact details (CLAUDE.md §7.2), so it is safe in a preview.
 */
export function notificationText(
  n: AppNotification,
  timeZone: string,
): { title: string; body: string } {
  const when = `${formatInTimeZone(n.start, timeZone, 'EEE, MMM d')}, ${formatSlotLabel(n.start, n.end, timeZone)}`
  const more = n.slotCount > 1 ? ` and ${String(n.slotCount - 1)} more` : ''
  switch (n.kind) {
    case 'booking_confirmed':
      return { title: 'Booking confirmed', body: `${n.courtName}, ${when}${more}` }
    case 'booking_cancelled':
      return {
        title: n.byStaff ? 'The club cancelled your booking' : 'Booking cancelled',
        body: `${n.courtName}, ${when}`,
      }
    case 'booking_moved':
      return { title: 'The club moved your booking', body: `Now ${n.courtName}, ${when}` }
    case 'membership_expiring':
      return {
        title: 'Your membership ends soon',
        body: `${n.planName ?? 'Your plan'} ends on ${n.endsOn ? format(parseISO(n.endsOn), 'EEE, MMM d') : 'its end date'}. Ask the club to renew it.`,
      }
    case 'waitlist_promoted':
      return { title: 'You’re in: a place opened up', body: `${n.courtName}, ${when}` }
    case 'session_cancelled':
      return { title: 'The club cancelled a session', body: `${n.courtName}, ${when}` }
    case 'subscription_due': {
      const due = n.dueOn ? format(parseISO(n.dueOn), 'EEE, MMM d') : 'soon'
      const days = n.daysLeft ?? 0
      if (days < 0)
        return {
          title: 'Platform payment overdue',
          body: `The club’s subscription was due on ${due}. Please pay to keep the club open.`,
        }
      return {
        title: days === 0 ? 'Platform payment due today' : 'Platform payment due soon',
        body: `The club’s subscription is due on ${due}.`,
      }
    }
    case 'booking_reminder':
      return {
        title: `Starts at ${formatInTimeZone(n.start, timeZone, 'h:mm a')}`,
        body: `${n.courtName}, ${when}`,
      }
  }
}

/** "5 min ago", "3 h ago", or the date. */
export function timeAgo(date: Date, now: Date, timeZone: string): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${String(minutes)} min ago`
  if (minutes < 24 * 60) return `${String(Math.floor(minutes / 60))} h ago`
  return formatInTimeZone(date, timeZone, 'MMM d')
}
