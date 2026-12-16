import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { FormField } from '@/components/ui/form-field'
import { SidePanel } from '@/components/ui/side-panel'
import { UnsavedChangesGuard } from '@/components/ui/unsaved-changes'
import { addOrgUserSchema, ORG_ROLES } from '../../../../supabase/functions/_shared/add-org-user'
import { AddOrgUserError } from '../api'
import { addUserErrorMessage, roleLabel } from '../copy'
import { useAddOrgUser } from '../hooks'

// The form edits everything but the company, which comes from the page.
const formSchema = addOrgUserSchema.omit({ orgId: true })
type FormValues = z.input<typeof formSchema>
const FORM_ID = 'add-user-form'

/**
 * Add a person to a club: the super admin, or the club's owner/admin (ADR-031). New people get
 * an invite email to set their password; people who already have an account are added straight
 * away. Only the super admin may pick the owner role (the database enforces it too).
 */
export function AddUserPanel({
  orgId,
  companyName,
  maxUsers,
  allowOwner = true,
  onClose,
}: {
  orgId: string
  companyName: string
  maxUsers: number | null
  /** false on the club side: the owner role is not offered. */
  allowOwner?: boolean
  onClose: () => void
}) {
  const roles = allowOwner ? ORG_ROLES : ORG_ROLES.filter((r) => r !== 'owner')
  const add = useAddOrgUser(orgId)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const form = useForm<FormValues, unknown, z.output<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { fullName: '', email: '', role: 'member' },
  })
  const { errors, isDirty, isSubmitting } = form.formState

  const requestClose = () => {
    if (isDirty && !isSubmitting) setConfirmDiscard(true)
    else onClose()
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null)
    try {
      const result = await add.mutateAsync({ orgId, ...values })
      toast.success(
        result.invited
          ? `Invite sent to ${values.email}`
          : `${values.fullName} added to ${companyName}`,
      )
      form.reset(values)
      onClose()
    } catch (error) {
      const code = error instanceof AddOrgUserError ? error.code : 'server_error'
      if (code === 'already_member') {
        form.setError(
          'email',
          { message: addUserErrorMessage(code, maxUsers) },
          { shouldFocus: true },
        )
      } else {
        setFormError(addUserErrorMessage(code, maxUsers))
      }
    }
  })

  return (
    <>
      <SidePanel
        open
        onOpenChange={(open) => {
          if (!open) requestClose()
        }}
        title="Add a person"
        description={`They’ll get access to ${companyName}. New people get an email to set their password.`}
        footer={
          <>
            <Button variant="ghost" onClick={requestClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} disabled={isSubmitting}>
              {isSubmitting ? 'Adding…' : 'Add person'}
            </Button>
          </>
        }
      >
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => void onSubmit(event)}
          className="flex flex-col gap-5"
        >
          {formError ? (
            <p
              role="alert"
              className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {formError}
            </p>
          ) : null}
          <FormField
            label="Full name"
            autoComplete="off"
            error={errors.fullName?.message}
            {...form.register('fullName')}
          />
          <FormField
            label="Email"
            type="email"
            autoComplete="off"
            spellCheck={false}
            error={errors.email?.message}
            {...form.register('email')}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="add-user-role" className="text-sm font-medium">
              Role
            </label>
            <p id="add-user-role-help" className="text-sm text-muted-foreground">
              Owners, admins, front desk and coaches use the club console. Members use the member
              app.
            </p>
            <select
              id="add-user-role"
              aria-describedby="add-user-role-help"
              className="min-h-11 rounded-control border border-border-strong bg-surface px-3 text-base"
              {...form.register('role')}
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </select>
          </div>
        </form>
      </SidePanel>
      <UnsavedChangesGuard when={isDirty && !isSubmitting} />
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Discard this person?"
        description="The details you entered haven’t been saved."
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
