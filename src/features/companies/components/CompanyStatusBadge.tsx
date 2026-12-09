import { cn } from '@/lib/utils'
import type { CompanyStatus } from '../api'
import { companyStatusLabel, companyStatusStyle } from '../status'

/** Status as text + icon, never colour alone (CLAUDE.md §6.5). */
export function CompanyStatusBadge({ status }: { status: CompanyStatus }) {
  const { className, Icon } = companyStatusStyle(status)
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {companyStatusLabel(status)}
    </span>
  )
}
