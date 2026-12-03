import { forwardRef, useId, type ComponentPropsWithoutRef } from 'react'
import { cn } from '@/lib/utils'

type FormFieldProps = ComponentPropsWithoutRef<'input'> & {
  label: string
  error?: string | undefined
  hint?: string | undefined
}

/**
 * Labelled input with hint and inline error wired up for screen readers
 * (aria-invalid + aria-describedby). Pass react-hook-form's register() spread; the ref is
 * forwarded so the form can read values and move focus to invalid fields.
 */
export const FormField = forwardRef<HTMLInputElement, FormFieldProps>(function FormField(
  { label, error, hint, className, id, ...inputProps },
  ref,
) {
  // React 18 ids contain colons, which break CSS-selector based id lookups.
  const autoId = useId().replace(/:/g, '')
  const inputId = id ?? autoId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(
          'min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base',
          error && 'border-danger',
          className,
        )}
        {...inputProps}
      />
      {error ? (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
})
