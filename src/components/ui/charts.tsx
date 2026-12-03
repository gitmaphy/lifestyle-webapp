import { useId, useState, type ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'
import { Button } from './button'
import { CHART_COLORS } from './chart-colors'
import { Card, CardHeader } from './card'

export type ChartSeries = { key: string; label: string }
export type ChartRow = Record<string, string | number>

/** Reads a field by name without dynamic property access on arbitrary objects. */
function field(row: ChartRow, key: string): string | number | undefined {
  return new Map(Object.entries(row)).get(key)
}

function colorAt(index: number): string {
  return CHART_COLORS[index % CHART_COLORS.length] ?? 'var(--chart-1)'
}

const axisProps = {
  tick: { fill: 'var(--muted-foreground)', fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const

const tooltipProps = {
  contentStyle: {
    background: 'var(--foreground)',
    color: 'var(--background)',
    border: 'none',
    borderRadius: 8,
    fontSize: 12,
  },
  itemStyle: { color: 'var(--background)' },
  labelStyle: { color: 'var(--background)' },
  cursor: { stroke: 'var(--chart-grid)' },
} as const

/** Dot + label legend. */
export function ChartLegend({ series }: { series: ChartSeries[] }) {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      {series.map((s, i) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={{ background: colorAt(i) }}
          />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

/**
 * Chart card (CLAUDE.md §6.7): title, controls, legend, the chart, and a "View data" table so
 * every value is available without seeing the chart.
 */
export function ChartCard({
  title,
  actions,
  series,
  rows,
  categoryKey,
  categoryLabel,
  tableSeries,
  children,
}: {
  title: string
  actions?: ReactNode
  /** Legend entries. */
  series: ChartSeries[]
  /** Value columns of the "View data" table; defaults to `series` (differs for donuts). */
  tableSeries?: ChartSeries[]
  rows: ChartRow[]
  categoryKey: string
  categoryLabel: string
  children: ReactNode
}) {
  const [showData, setShowData] = useState(false)
  const columns = tableSeries ?? series
  const tableId = useId()
  return (
    <Card className="animate-enter flex flex-col gap-4">
      <CardHeader title={title} actions={actions} />
      <ChartLegend series={series} />
      {/* The chart itself is decorative for assistive tech; the table below carries the data. */}
      <div aria-hidden="true" className="aspect-[2/1] w-full">
        {children}
      </div>
      <div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={showData}
          aria-controls={tableId}
          onClick={() => {
            setShowData((v) => !v)
          }}
        >
          {showData ? 'Hide data' : 'View data'}
        </Button>
        <div id={tableId} hidden={!showData} className="mt-2 overflow-x-auto">
          <table className="tabular w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="text-left text-xs text-muted-foreground uppercase">
                <th scope="col" className="py-2 pr-4 font-medium">
                  {categoryLabel}
                </th>
                {columns.map((s) => (
                  <th key={s.key} scope="col" className="py-2 pr-4 font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={String(field(row, categoryKey))} className="border-t border-border">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    {field(row, categoryKey)}
                  </th>
                  {columns.map((s) => (
                    <td key={s.key} className="py-2 pr-4">
                      {field(row, s.key)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  )
}

/** Line/area chart: current vs comparison (chart-1 vs chart-2). */
export function TrendAreaChart({
  rows,
  categoryKey,
  series,
}: {
  rows: ChartRow[]
  categoryKey: string
  series: ChartSeries[]
}) {
  const animate = !usePrefersReducedMotion()
  const gradientId = useId().replace(/:/g, '')
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        accessibilityLayer={false}
        data={rows}
        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--chart-grid)" />
        <XAxis dataKey={categoryKey} {...axisProps} />
        <YAxis {...axisProps} />
        <Tooltip {...tooltipProps} />
        {series.map((s, i) => (
          <Area
            isAnimationActive={animate}
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={colorAt(i)}
            strokeWidth={2}
            {...(i === 0 ? {} : { strokeDasharray: '6 4' })}
            fill={i === 0 ? `url(#${gradientId})` : 'transparent'}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Paired bars for comparisons, rounded top 4px. */
export function PairedBarChart({
  rows,
  categoryKey,
  series,
}: {
  rows: ChartRow[]
  categoryKey: string
  series: ChartSeries[]
}) {
  const animate = !usePrefersReducedMotion()
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        accessibilityLayer={false}
        data={rows}
        margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--chart-grid)" />
        <XAxis dataKey={categoryKey} {...axisProps} />
        <YAxis {...axisProps} />
        <Tooltip {...tooltipProps} cursor={{ fill: 'var(--surface-muted)' }} />
        {series.map((s, i) => (
          <Bar
            isAnimationActive={animate}
            key={s.key}
            dataKey={s.key}
            name={s.label}
            fill={colorAt(i)}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Donut with the total in the centre. */
export function DonutChart({
  rows,
  categoryKey,
  valueKey,
  centerLabel,
  centerValue,
}: {
  rows: ChartRow[]
  categoryKey: string
  valueKey: string
  centerLabel: string
  centerValue: string
}) {
  const animate = !usePrefersReducedMotion()
  return (
    <div className="relative h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart accessibilityLayer={false}>
          <Pie
            isAnimationActive={animate}
            data={rows.map((row, i) => ({ ...row, fill: colorAt(i) }))}
            dataKey={valueKey}
            nameKey={categoryKey}
            innerRadius="62%"
            outerRadius="90%"
            paddingAngle={2}
            rootTabIndex={-1}
            stroke="var(--surface)"
          ></Pie>
          <Tooltip {...tooltipProps} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="tabular text-2xl font-semibold">{centerValue}</span>
        <span className="text-xs text-muted-foreground">{centerLabel}</span>
      </div>
    </div>
  )
}
