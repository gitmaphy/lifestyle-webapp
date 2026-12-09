import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { FormAlert } from '@/components/ui/page-status'
import { sendPasswordReset } from '../api'
import { authCopy } from '../copy'
import { forgotPasswordSchema, type ForgotPasswordValues } from '../schemas'

const copy = authCopy.forgot

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState(false)
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false)
    try {
      await sendPasswordReset(values.email)
      setSent(true)
    } catch {
      setFailed(true)
    }
  })

  return (
    <PlaceholderPage title={copy.title} description={copy.description}>
      {sent ? (
        <p role="status" className="max-w-sm">
          {copy.sent}
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(e) => void onSubmit(e)}
          className="flex max-w-sm flex-col gap-4"
        >
          {failed ? <FormAlert message={authCopy.loadError} /> : null}
          <FormField
            label={authCopy.fields.email}
            type="email"
            autoComplete="email"
            inputMode="email"
            error={errors.email?.message}
            {...form.register('email')}
          />
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? copy.pending : copy.submit}
          </Button>
        </form>
      )}
      <Link
        to="/login"
        className="inline-flex min-h-11 items-center self-start text-sm text-primary underline underline-offset-4"
      >
        {copy.back}
      </Link>
    </PlaceholderPage>
  )
}
