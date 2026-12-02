import { Button } from './button'

/** Full-area loading state, announced politely to screen readers. */
export function PageLoading({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="py-12 text-center text-muted-foreground">
      {label}
    </div>
  )
}

/** Full-area error with a retry action. */
export function PageError({
  message,
  retryLabel,
  onRetry,
}: {
  message: string
  retryLabel: string
  onRetry: () => void
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-12">
      <p>{message}</p>
      <Button variant="outline" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  )
}

/** Inline form-level error (for example a failed sign-in). */
export function FormAlert({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-md border border-danger px-3 py-2 text-sm text-danger">
      {message}
    </p>
  )
}
