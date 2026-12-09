import { forwardRef, type ComponentPropsWithoutRef } from 'react'
import { cn } from '@/lib/utils'

/**
 * Input for a settings PanelRow: the row's label points at `id`, its help text is `${id}-help`,
 * and an inline error (if any) is `${id}-error`, all linked for screen readers.
 */
export const RowInput = forwardRef<
  HTMLInputElement,
  ComponentPropsWithoutRef<'input'> & { id: string; error?: string | undefined; hasHelp?: boolean }
>(function RowInput({ id, error, hasHelp = true, className, ...props }, ref) {
  const describedBy =
    [hasHelp ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') ||
    undefined
  return (
    <div className="flex w-full flex-col gap-1.5">
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-11 w-full rounded-control border border-border-strong bg-surface px-3 text-base read-only:bg-surface-muted',
          error && 'border-danger',
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
})
