import type { ReactNode } from 'react'
import { Card } from './card'
import { TrendPill } from './trend-pill'

type KpiCardProps = {
  label: string
  value: string
  icon?: ReactNode
  /** Footer period, for example "Last 30 days". */
  period: string
  change?: number
  higherIsBetter?: boolean
  comparedTo?: string
  actions?: ReactNode
}

/** KPI card (CLAUDE.md §6.7): muted label, one big tabular value, period + trend pill. */
export function KpiCard({
  label,
  value,
  icon,
  period,
  change,
  higherIsBetter,
  comparedTo = 'the previous period',
  actions,
}: KpiCardProps) {
  return (
    <Card className="animate-enter flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          {icon}
          {label}
        </h2>
        {actions ? <div className="-my-2">{actions}</div> : null}
      </div>
      <p className="tabular text-3xl leading-9 font-semibold">{value}</p>
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{period}</span>
        {change === undefined ? null : (
          <TrendPill
            change={change}
            comparedTo={comparedTo}
            {...(higherIsBetter === undefined ? {} : { higherIsBetter })}
          />
        )}
      </div>
    </Card>
  )
}
