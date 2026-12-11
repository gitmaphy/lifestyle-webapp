import { AlertTriangle, CheckCircle2, Clock, MinusCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { dueLabel, dueState } from '../format'

/** Payment state as text + icon, never colour alone (CLAUDE.md §6.5). */
export function DueBadge({ daysLeft }: { daysLeft: number | null }) {
  const state = dueState(daysLeft)
  const style = (() => {
    switch (state) {
      case 'overdue':
        return { className: 'bg-danger-soft text-danger', Icon: AlertTriangle }
      case 'today':
      case 'soon':
        return { className: 'bg-warning-soft text-warning', Icon: Clock }
      case 'ok':
        return { className: 'bg-success-soft text-success', Icon: CheckCircle2 }
      case 'none':
        return { className: 'bg-surface-muted text-muted-foreground', Icon: MinusCircle }
    }
  })()
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        style.className,
      )}
    >
      <style.Icon aria-hidden="true" className="size-3.5" />
      {dueLabel(daysLeft)}
    </span>
  )
}
