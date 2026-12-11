/**
 * Mirror of private.backup_latest_slot() and the retention rule (ADR-029), for unit tests and
 * the Drive clean-up. Times are worked out in the schedule's time zone.
 */
export type Schedule = {
  frequency: 'daily' | 'weekly'
  /** ISO weekday 1 (Mon) – 7 (Sun). */
  weekday: number
  /** "HH:MM". */
  time: string
  timeZone: string
}

function zonedParts(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(at)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  const isoWeekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(get('weekday')) + 1
  return {
    y: Number(get('year')),
    m: Number(get('month')),
    d: Number(get('day')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    isoWeekday,
  }
}

/** The instant of wall time y-m-d hh:mm in the time zone. */
function zonedInstant(y: number, m: number, d: number, minutes: number, timeZone: string): Date {
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
  // Correct by the zone's offset at that moment (twice, for offset changes).
  let t = guess
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(t), timeZone)
    const shown = Date.UTC(p.y, p.m - 1, p.d, Math.floor(p.minutes / 60), p.minutes % 60)
    t += guess - shown
  }
  return new Date(t)
}

export function latestSlot(now: Date, s: Schedule): Date {
  const p = zonedParts(now, s.timeZone)
  const [hh, mm] = s.time.split(':').map(Number)
  const slotMinutes = (hh ?? 0) * 60 + (mm ?? 0)
  let back = 0
  if (s.frequency === 'weekly') {
    back = (p.isoWeekday - s.weekday + 7) % 7
    if (back === 0 && p.minutes < slotMinutes) back = 7
  } else if (p.minutes < slotMinutes) {
    back = 1
  }
  const day = new Date(Date.UTC(p.y, p.m - 1, p.d - back))
  return zonedInstant(
    day.getUTCFullYear(),
    day.getUTCMonth() + 1,
    day.getUTCDate(),
    slotMinutes,
    s.timeZone,
  )
}

export function isDue(now: Date, s: Schedule, lastScheduledStart: Date | null): boolean {
  const slot = latestSlot(now, s)
  return lastScheduledStart === null || lastScheduledStart.getTime() < slot.getTime()
}

/** Backups to move to the Drive trash: all but the newest `keep`. */
export function pickExpired<T extends { createdTime: string }>(files: T[], keep: number): T[] {
  return [...files]
    .sort((a, b) => b.createdTime.localeCompare(a.createdTime))
    .slice(Math.max(keep, 1))
}
