import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { SidePanel } from '@/components/ui/side-panel'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import { useState } from 'react'

/**
 * Side panel with a form, a form-level error, Cancel/Save, and a discard check when the form
 * has unsaved changes. Shared by the facility, court and block panels.
 */
export function PanelForm({
  formId,
  title,
  description,
  submitLabel,
  pendingLabel,
  isDirty,
  isSubmitting,
  formError,
  onSubmit,
  onClose,
  children,
}: {
  formId: string
  title: string
  description?: string
  submitLabel: string
  pendingLabel: string
  isDirty: boolean
  isSubmitting: boolean
  formError: string | null
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
  onClose: () => void
  children: ReactNode
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const requestClose = () => {
    if (isDirty && !isSubmitting) setConfirmDiscard(true)
    else onClose()
  }
  return (
    <>
      <SidePanel
        open
        onOpenChange={(open) => {
          if (!open) requestClose()
        }}
        title={title}
        {...(description ? { description } : {})}
        footer={
          <>
            <Button variant="ghost" onClick={requestClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form={formId} disabled={isSubmitting}>
              {isSubmitting ? pendingLabel : submitLabel}
            </Button>
          </>
        }
      >
        <form id={formId} noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
          {formError ? (
            <p
              role="alert"
              className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {formError}
            </p>
          ) : null}
          {children}
        </form>
      </SidePanel>
      <UnsavedChangesGuard when={isDirty && !isSubmitting} />
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard your changes?"
        description="What you entered hasn’t been saved."
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => {
          setConfirmDiscard(false)
          onClose()
        }}
      />
    </>
  )
}
