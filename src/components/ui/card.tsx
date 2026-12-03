import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** White card on the soft canvas (CLAUDE.md §6.6). Cards never nest inside cards. */
export function Card({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'rounded-card border border-border bg-surface p-4 shadow-card sm:p-6',
        className,
      )}
      {...props}
    />
  )
}

/** Card title (h2) with an optional actions slot on the right. */
export function CardHeader({
  title,
  icon,
  actions,
  titleId,
}: {
  title: string
  icon?: ReactNode
  actions?: ReactNode
  titleId?: string
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 id={titleId} className="flex items-center gap-2 text-base font-medium">
        {icon}
        {title}
      </h2>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  )
}
