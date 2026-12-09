import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { FormAlert, PageError, PageLoading } from '@/components/ui/page-status'
import { updatePassword } from '../api'
import { useAuth } from '../auth-context'
import { authCopy } from '../copy'
import { useAssuranceLevel } from '../hooks'
import { newPasswordSchema, type NewPasswordValues } from '../schemas'

const copy = authCopy.reset

/**
 * Reached from the reset email. The Supabase client turns the link into a short-lived recovery
 * session; without one the link has expired.
 */
export function ResetPasswordPage() {
  const auth = useAuth()
  if (auth.status === 'loading') return <PageLoading label={authCopy.loading} />

  return (
    <PlaceholderPage title={copy.title} description={copy.description}>
      {auth.status === 'signed-out' ? (
        <>
          <FormAlert message={copy.expired} />
          <Link
            to="/forgot-password"
            className="inline-flex min-h-11 items-center self-start text-sm text-primary underline underline-offset-4"
          >
            {authCopy.forgot.submit}
          </Link>
        </>
      ) : (
        <ResetPasswordStep />
      )}
    </PlaceholderPage>
  )
}

/**
 * Accounts with two-step sign-in must enter a code before the password can change
 * (Supabase requires an aal2 session for that).
 */
function ResetPasswordStep() {
  const aal = useAssuranceLevel()
  if (aal.isPending) return <PageLoading label={authCopy.loading} />
  if (aal.isError) {
    return (
      <PageError
        message={authCopy.loadError}
        retryLabel={authCopy.retry}
        onRetry={() => void aal.refetch()}
      />
    )
  }
  if (aal.data.next === 'aal2' && aal.data.current !== 'aal2') {
    return (
      <>
        <p>{copy.needsMfa}</p>
        <div>
          <Button asChild>
            <Link to={`/mfa?next=${encodeURIComponent('/reset-password')}`}>
              {copy.needsMfaAction}
            </Link>
          </Button>
        </div>
      </>
    )
  }
  return <NewPasswordForm />
}

function NewPasswordForm() {
  const [done, setDone] = useState(false)
  const [failed, setFailed] = useState(false)
  const form = useForm<NewPasswordValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: '', confirm: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false)
    try {
      await updatePassword(values.password)
      setDone(true)
    } catch {
      setFailed(true)
    }
  })

  if (done) {
    return (
      <>
        <p role="status">{copy.done}</p>
        <div>
          <Button asChild>
            <Link to="/start">{authCopy.notMember.back}</Link>
          </Button>
        </div>
      </>
    )
  }

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex max-w-sm flex-col gap-4">
      {failed ? <FormAlert message={copy.error} /> : null}
      <FormField
        label={authCopy.fields.newPassword}
        hint={authCopy.validation.passwordRules}
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <FormField
        label={authCopy.fields.confirmPassword}
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...form.register('confirm')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? copy.pending : copy.submit}
      </Button>
    </form>
  )
}
