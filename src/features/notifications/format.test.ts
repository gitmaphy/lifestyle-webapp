import { describe, expect, it } from 'vitest'
import type { AppNotification } from './api'
import { notificationText, timeAgo } from './format'

const tz = 'Asia/Manila'
const base: AppNotification = {
  id: 'n-1',
  kind: 'booking_confirmed',
  createdAt: new Date('2026-12-10T01:00:00Z'),
  read: false,
  courtName: 'Court 1',
  start: new Date('2026-12-11T01:00:00Z'), // 9:00 AM Manila
  end: new Date('2026-12-11T02:00:00Z'),
  slotCount: 1,
  byStaff: false,
  planName: null,
  endsOn: null,
  dueOn: null,
  daysLeft: null,
}

describe('notificationText', () => {
  it('describes each kind with the court and club time', () => {
    expect(notificationText(base, tz)).toEqual({
      title: 'Booking confirmed',
      body: 'Court 1, Fri, Dec 11, 9:00 → 10:00 AM',
    })
    expect(notificationText({ ...base, slotCount: 3 }, tz).body).toBe(
      'Court 1, Fri, Dec 11, 9:00 → 10:00 AM and 2 more',
    )
    expect(notificationText({ ...base, kind: 'booking_cancelled', byStaff: true }, tz).title).toBe(
      'The club cancelled your booking',
    )
    expect(notificationText({ ...base, kind: 'booking_cancelled' }, tz).title).toBe(
      'Booking cancelled',
    )
    expect(notificationText({ ...base, kind: 'booking_moved' }, tz).body).toBe(
      'Now Court 1, Fri, Dec 11, 9:00 → 10:00 AM',
    )
    expect(notificationText({ ...base, kind: 'booking_reminder' }, tz).title).toBe(
      'Starts at 9:00 AM',
    )
    expect(
      notificationText(
        { ...base, kind: 'membership_expiring', planName: 'Annual', endsOn: '2026-12-17' },
        tz,
      ),
    ).toEqual({
      title: 'Your membership ends soon',
      body: 'Annual ends on Thu, Dec 17. Ask the club to renew it.',
    })
  })
})

describe('subscription reminders', () => {
  it('say when the platform payment is due, or that it is overdue', () => {
    const sub = { ...base, kind: 'subscription_due' as const, dueOn: '2026-12-17' }
    expect(notificationText({ ...sub, daysLeft: 7 }, tz)).toEqual({
      title: 'Platform payment due soon',
      body: 'The club’s subscription is due on Thu, Dec 17.',
    })
    expect(notificationText({ ...sub, daysLeft: 0 }, tz).title).toBe('Platform payment due today')
    expect(notificationText({ ...sub, daysLeft: -1 }, tz).title).toBe('Platform payment overdue')
  })
})

describe('timeAgo', () => {
  const now = new Date('2026-12-10T05:00:00Z')
  it('is short and relative for recent items', () => {
    expect(timeAgo(new Date('2026-12-10T04:59:40Z'), now, tz)).toBe('Just now')
    expect(timeAgo(new Date('2026-12-10T04:45:00Z'), now, tz)).toBe('15 min ago')
    expect(timeAgo(new Date('2026-12-10T01:00:00Z'), now, tz)).toBe('4 h ago')
    expect(timeAgo(new Date('2026-12-08T01:00:00Z'), now, tz)).toBe('Dec 8')
  })
})
