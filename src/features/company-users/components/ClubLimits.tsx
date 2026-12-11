import type { LimitKind, OrgLimit } from '../api'
import { UsageSummary } from './UsageSummary'

function limitLabel(kind: LimitKind): { title: string; noun: string } {
  switch (kind) {
    case 'users':
      return { title: 'People', noun: 'people' }
    case 'coaches':
      return { title: 'Coaches', noun: 'coaches' }
    case 'courts':
      return { title: 'Courts and areas', noun: 'courts and areas' }
    case 'lesson_types':
      return { title: 'Lesson types', noun: 'lesson types' }
  }
}

/** The club's limits set by the platform admin (ADR-031), one row each. */
export function ClubLimits({ limits }: { limits: OrgLimit[] }) {
  return (
    <ul className="flex flex-col divide-y divide-border">
      {limits.map((limit) => {
        const label = limitLabel(limit.kind)
        return (
          <li
            key={limit.kind}
            className="grid gap-2 px-4 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:px-6"
          >
            <span className="text-sm font-medium">{label.title}</span>
            <UsageSummary usage={{ used: limit.used, max: limit.max }} noun={label.noun} />
          </li>
        )
      })}
    </ul>
  )
}
