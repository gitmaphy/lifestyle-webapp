import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { trendDirection } from './trend'

type TrendPillProps = {
  /** Percentage change, for example 32.8 or -4.1. */
  change: number
  /** Whether a rise is good for this metric (cancellations: false). Default true. */
  higherIsBetter?: boolean
  /** Comparison period for the accessible label, for example "previous 30 days". */
  comparedTo: string
}

/**
 * Trend pill (CLAUDE.md §6.7): arrow + percentage as text, colour as a second cue only.
 * Good changes are green, bad changes red, regardless of direction.
 */
export function TrendPill({ change, higherIsBetter = true, comparedTo }: TrendPillProps) {
  // Direction follows the rounded value shown, so "0.0%" is never coloured as a change.
  const rounded = Math.round(change * 10) / 10
  const direction = trendDirection(rounded)
  const good = direction === 'flat' ? null : (direction === 'up') === higherIsBetter
  const value = `${Math.abs(rounded).toFixed(1)}%`
  const words = direction === 'up' ? 'Up' : direction === 'down' ? 'Down' : 'No change,'
  const Icon =
    direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : ArrowRight

  return (
    <span
      className={cn(
        'tabular inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        good === true && 'bg-success-soft text-success',
        good === false && 'bg-danger-soft text-danger',
        good === null && 'bg-surface-muted text-muted-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{`${words} ${value} versus ${comparedTo}`}</span>
    </span>
  )
}
