import { AlertCircle, Inbox } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'

/** Placeholder block with the same size as the loaded content (no layout shift). */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-control bg-surface-muted', className)}
      {...props}
    />
  )
}

/** Empty state: what this is, why it's empty, how to start (CLAUDE.md §6.4). */
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span aria-hidden="true" className="text-muted-foreground [&_svg]:size-8">
        {icon ?? <Inbox />}
      </span>
      <p className="font-medium">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

/** Inline error with retry, for use inside a card or panel. */
export function ErrorState({
  message,
  retryLabel = 'Try again',
  onRetry,
}: {
  message: string
  retryLabel?: string
  onRetry: () => void
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-6">
      <p className="flex items-center gap-2 text-danger">
        <AlertCircle aria-hidden="true" className="size-4" />
        {message}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  )
}
