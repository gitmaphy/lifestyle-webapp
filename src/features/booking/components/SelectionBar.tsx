import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** Sticky summary of the selected slots with the way on to Review (CLAUDE.md §6.2). */
export function SelectionBar({
  count,
  dates,
  total,
  reviewTo,
  onClear,
}: {
  count: number
  dates: number
  total: string
  reviewTo: string
  onClear: () => void
}) {
  if (count === 0) return null
  return (
    <div className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface px-4 py-3 shadow-pop md:bottom-4">
      <p role="status" className="text-sm">
        <span className="font-semibold">
          {count} {count === 1 ? 'slot' : 'slots'}
        </span>
        {dates > 1 ? ` on ${String(dates)} dates` : ''} ·{' '}
        <span className="font-semibold tabular-nums">{total}</span>
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onClear}>
          Clear <span className="sr-only">selection</span>
        </Button>
        <Button asChild>
          <Link to={reviewTo}>Continue</Link>
        </Button>
      </div>
    </div>
  )
}
