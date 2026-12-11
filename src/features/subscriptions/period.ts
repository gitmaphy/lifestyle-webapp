import { addDays, addMonths, addYears, parseISO } from 'date-fns'
import type { BillingCycle } from './api'

/** Same period maths as the database: from the day after paid until, one cycle, inclusive. */
export function nextPeriod(paidUntil: string | null, paidOn: string, cycle: BillingCycle) {
  const from = paidUntil ? addDays(parseISO(paidUntil), 1) : parseISO(paidOn)
  const end = (() => {
    switch (cycle) {
      case 'monthly':
        return addMonths(from, 1)
      case 'quarterly':
        return addMonths(from, 3)
      case 'annual':
        return addYears(from, 1)
    }
  })()
  return { from, to: addDays(end, -1) }
}
