const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export function weekdayName(weekday: number): string {
  return DAYS[weekday - 1] ?? ''
}

/** "9:00 AM" from "09:00". */
export function clock(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour = h % 12 === 0 ? 12 : h % 12
  return `${String(hour)}:${String(m).padStart(2, '0')} ${suffix}`
}

export function lessonLength(minutes: number): string {
  if (minutes % 60 === 0) return minutes === 60 ? '1 hour' : `${String(minutes / 60)} hours`
  return minutes < 60 ? `${String(minutes)} minutes` : `${String(minutes / 60)} hours`
}
