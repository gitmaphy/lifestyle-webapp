import { CircleCheck, CircleDashed, CircleOff, Clock, Snowflake } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { MemberState } from '../api'
import { stateLabel } from '../format'

/** Membership state as icon + text, never colour alone (CLAUDE.md §6.5). */
export function StateBadge({ state }: { state: MemberState }) {
  const Icon =
    state === 'active'
      ? CircleCheck
      : state === 'frozen'
        ? Snowflake
        : state === 'upcoming'
          ? Clock
          : state === 'none'
            ? CircleDashed
            : CircleOff
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        state === 'active' && 'bg-success-soft text-success',
        (state === 'expired' || state === 'used_up' || state === 'frozen') &&
          'bg-warning-soft text-warning',
        (state === 'none' || state === 'cancelled' || state === 'upcoming') &&
          'bg-surface-muted text-muted-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {stateLabel(state)}
    </span>
  )
}
