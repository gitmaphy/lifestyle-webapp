export type TrendDirection = 'up' | 'down' | 'flat'

export function trendDirection(change: number): TrendDirection {
  if (change > 0) return 'up'
  if (change < 0) return 'down'
  return 'flat'
}
