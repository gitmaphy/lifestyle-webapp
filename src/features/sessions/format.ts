import type { ClubSession, SessionKind } from './api'

export function kindLabel(kind: SessionKind): string {
  switch (kind) {
    case 'class':
      return 'Class'
    case 'clinic':
      return 'Clinic'
    case 'open_play':
      return 'Open play'
  }
}

/** Places as text (never colour alone): "3 of 8 places left", "Full · 2 waiting". */
export function placesText(s: Pick<ClubSession, 'capacity' | 'joined' | 'waitlisted'>): string {
  const left = Math.max(s.capacity - s.joined, 0)
  if (left > 0)
    return `${String(left)} of ${String(s.capacity)} ${s.capacity === 1 ? 'place' : 'places'} left`
  return s.waitlisted > 0 ? `Full · ${String(s.waitlisted)} waiting` : 'Full'
}

export function myStatusText(s: Pick<ClubSession, 'myStatus' | 'myPlace'>): string | null {
  switch (s.myStatus) {
    case 'joined':
      return 'You’re in'
    case 'waitlisted':
      return s.myPlace === 1
        ? 'On the waitlist · next in line'
        : `On the waitlist · number ${String(s.myPlace ?? 0)}`
    case 'cancelled':
    case null:
      return null
  }
}
