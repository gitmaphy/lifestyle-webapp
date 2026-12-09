import type { Audience, Weekday } from './api'

export function weekdayName(day: Weekday): string {
  switch (day) {
    case 1:
      return 'Monday'
    case 2:
      return 'Tuesday'
    case 3:
      return 'Wednesday'
    case 4:
      return 'Thursday'
    case 5:
      return 'Friday'
    case 6:
      return 'Saturday'
    case 7:
      return 'Sunday'
  }
}

const short = (d: Weekday) => weekdayName(d).slice(0, 3)

/** "Every day", "Mon–Fri", "Sat, Sun", "Mon, Wed–Fri". */
export function formatWeekdays(days: readonly Weekday[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b)
  if (sorted.length === 7) return 'Every day'
  const runs: Weekday[][] = []
  for (const day of sorted) {
    const run = runs.at(-1)
    if (run?.at(-1) === day - 1) run.push(day)
    else runs.push([day])
  }
  return runs
    .flatMap((run) => {
      const first = run[0]
      const last = run.at(-1)
      if (first === undefined || last === undefined) return []
      if (run.length >= 3) return [`${short(first)}–${short(last)}`]
      return run.map(short)
    })
    .join(', ')
}

/** Minutes after midnight → "6:00 AM" ("12:00 AM" for midnight at either end). */
export function formatMinutes(minutes: number): string {
  const total = minutes % 1440
  const h24 = Math.floor(total / 60)
  const m = String(total % 60).padStart(2, '0')
  const period = h24 < 12 ? 'AM' : 'PM'
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12
  return `${String(h12)}:${m} ${period}`
}

export function audienceLabel(audience: Audience): string {
  switch (audience) {
    case 'member':
      return 'Members'
    case 'non_member':
      return 'Non-members'
  }
}
