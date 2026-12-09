import { Button } from '@/components/ui/button'

/** Sticky summary of the selected slots (CLAUDE.md §6.2). Checkout comes in session 013. */
export function SelectionBar({
  count,
  dates,
  total,
  onClear,
}: {
  count: number
  dates: number
  total: string
  onClear: () => void
}) {
  if (count === 0) return null
  return (
    <div
      role="status"
      className="sticky bottom-20 z-20 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-border bg-surface px-4 py-3 shadow-pop md:bottom-4"
    >
      <p className="text-sm">
        <span className="font-semibold">
          {count} {count === 1 ? 'slot' : 'slots'}
        </span>
        {dates > 1 ? ` on ${String(dates)} dates` : ''} ·{' '}
        <span className="font-semibold tabular-nums">{total}</span>
      </p>
      <Button variant="ghost" size="sm" onClick={onClear}>
        Clear selection
      </Button>
    </div>
  )
}
