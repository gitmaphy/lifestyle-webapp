import { cn } from '@/lib/utils'
import type { OrgUsage } from '../api'

/** "12 of 20 users" as text, with a bar that only repeats it visually (never colour alone). */
export function UsageSummary({ usage, noun = 'users' }: { usage: OrgUsage; noun?: string }) {
  const full = usage.max !== null && usage.used >= usage.max
  const percent = usage.max === null ? 0 : Math.min(100, Math.round((usage.used / usage.max) * 100))
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm">
        <span className="tabular text-base font-semibold">{usage.used}</span>{' '}
        {usage.max === null ? (
          <>{noun} · no limit</>
        ) : (
          <>
            of <span className="tabular">{usage.max}</span> {noun}
            {full ? <span className="ml-2 font-medium text-warning">Limit reached</span> : null}
          </>
        )}
      </p>
      {usage.max !== null ? (
        <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-chart-grid">
          <div
            className={cn('h-full rounded-full', full ? 'bg-warning' : 'bg-primary')}
            style={{ width: `${String(percent)}%` }}
          />
        </div>
      ) : null}
    </div>
  )
}
