export type ProgressItem = {
  label: string
  /** Display value, for example "86%" or "₱12,400". */
  value: string
  /** 0–100, width of the bar. */
  percent: number
}

/** Label + value + thin rounded bar on the grid track (CLAUDE.md §6.7). */
export function ProgressList({ items, label }: { items: ProgressItem[]; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col gap-4">
      {items.map((item) => {
        const percent = Math.min(100, Math.max(0, item.percent))
        return (
          <li key={item.label} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span>{item.label}</span>
              <span className="tabular font-medium">{item.value}</span>
            </div>
            <div
              role="progressbar"
              aria-label={item.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              className="h-2 overflow-hidden rounded-full bg-chart-grid"
            >
              <div
                className="h-full rounded-full bg-chart-1"
                style={{ width: `${String(percent)}%` }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
