import { format, parseISO } from 'date-fns'
import type { BillingCycle, PlatformPaymentMethod } from './api'

export function cycleLabel(cycle: BillingCycle): string {
  switch (cycle) {
    case 'monthly':
      return 'Monthly'
    case 'quarterly':
      return 'Every 3 months'
    case 'annual':
      return 'Yearly'
  }
}

export function cycleShort(cycle: BillingCycle): string {
  switch (cycle) {
    case 'monthly':
      return '/ month'
    case 'quarterly':
      return '/ 3 months'
    case 'annual':
      return '/ year'
  }
}

export function methodLabel(method: PlatformPaymentMethod): string {
  switch (method) {
    case 'bank_transfer':
      return 'Bank transfer'
    case 'cash':
      return 'Cash'
    case 'e_wallet':
      return 'E-wallet'
    case 'card':
      return 'Card'
    case 'other':
      return 'Other'
  }
}

export function formatDay(iso: string): string {
  return format(parseISO(iso), 'MMM d, yyyy')
}

export type DueState = 'none' | 'ok' | 'soon' | 'today' | 'overdue'

/** Where a company stands: no date set, fine, due within 7 days, due today, or overdue. */
export function dueState(daysLeft: number | null): DueState {
  if (daysLeft === null) return 'none'
  if (daysLeft < 0) return 'overdue'
  if (daysLeft === 0) return 'today'
  if (daysLeft <= 7) return 'soon'
  return 'ok'
}

/** "Due in 3 days", "Due today", "5 days overdue", "Paid". */
export function dueLabel(daysLeft: number | null): string {
  switch (dueState(daysLeft)) {
    case 'none':
      return 'No paid-until date'
    case 'overdue':
      return `${String(-(daysLeft ?? 0))} ${daysLeft === -1 ? 'day' : 'days'} overdue`
    case 'today':
      return 'Due today'
    case 'soon':
      return `Due in ${String(daysLeft)} ${daysLeft === 1 ? 'day' : 'days'}`
    case 'ok':
      return 'Paid'
  }
}
