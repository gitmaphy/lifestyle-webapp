import { formatInTimeZone } from 'date-fns-tz'
import { formatDay } from '@/features/memberships/format'
import type { CheckInReason, CheckInStatus } from './api'

/** Why a member can't check in, in plain words for the front desk. */
export function reasonText(reason: CheckInReason, s: CheckInStatus, timeZone: string): string {
  switch (reason) {
    case 'not_member':
      return 'This person isn’t a member of the club.'
    case 'no_membership':
      return 'No membership. Add one in Members first.'
    case 'not_started':
      return 'Their membership hasn’t started yet.'
    case 'expired':
      return s.endsOn
        ? `Their membership ended on ${formatDay(s.endsOn)}.`
        : 'Their membership has ended.'
    case 'frozen':
      return 'Their membership is frozen. Unfreeze it in Members to check them in.'
    case 'no_gym':
      return 'Their plan doesn’t include the gym.'
    case 'no_visits':
      return 'No visits left on their punch card.'
    case 'already_today':
      return s.checkedInAt
        ? `Already checked in today at ${formatInTimeZone(s.checkedInAt, timeZone, 'h:mm a')}.`
        : 'Already checked in today.'
  }
}
