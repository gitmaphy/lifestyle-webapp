import { format, parseISO } from 'date-fns'
import type { MemberState, Plan, PlanKind } from './api'

export function kindLabel(kind: PlanKind): string {
  switch (kind) {
    case 'monthly':
      return 'Monthly'
    case 'annual':
      return 'Annual'
    case 'day_pass':
      return 'Day pass'
    case 'punch_card':
      return 'Punch card'
  }
}

/** "1 month", "10 visits within 90 days". */
export function planLength(plan: Pick<Plan, 'kind' | 'visits' | 'validDays'>): string {
  switch (plan.kind) {
    case 'monthly':
      return '1 month'
    case 'annual':
      return '1 year'
    case 'day_pass':
      return '1 day'
    case 'punch_card':
      return `${String(plan.visits ?? 0)} visits within ${String(plan.validDays ?? 0)} days`
  }
}

export function stateLabel(state: MemberState): string {
  switch (state) {
    case 'active':
      return 'Active'
    case 'frozen':
      return 'Frozen'
    case 'upcoming':
      return 'Starts later'
    case 'expired':
      return 'Expired'
    case 'used_up':
      return 'No visits left'
    case 'cancelled':
      return 'Cancelled'
    case 'none':
      return 'No membership'
  }
}

/** "Dec 10, 2026" for a yyyy-MM-dd date (CLAUDE.md §3 dates). */
export function formatDay(date: string): string {
  return format(parseISO(date), 'MMM d, yyyy')
}

/** "1.5 hours", "1 hour", "30 minutes". */
export function formatHours(minutes: number): string {
  if (minutes > 0 && minutes < 60) return `${String(minutes)} minutes`
  const hours = Math.round((minutes / 60) * 10) / 10
  return `${String(hours)} ${hours === 1 ? 'hour' : 'hours'}`
}
