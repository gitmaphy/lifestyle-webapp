import { Archive, CircleCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Active / Archived as text + icon, never colour alone (CLAUDE.md §6.5). */
export function ActiveBadge({ active }: { active: boolean }) {
  const Icon = active ? CircleCheck : Archive
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        active ? 'bg-success-soft text-success' : 'bg-surface-muted text-muted-foreground',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {active ? 'Active' : 'Archived'}
    </span>
  )
}
