import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { FormAlert } from '@/components/ui/page-status'
import { signInWithPassword } from '../api'
import { useAuth } from '../auth-context'
import { authCopy } from '../copy'
import { safeNextPath } from '../routing'
import { signInSchema, type SignInValues } from '../schemas'

const copy = authCopy.signIn

export function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [failed, setFailed] = useState(false)
  const next = safeNextPath(params.get('next'))
  const startPath = next ? `/start?next=${encodeURIComponent(next)}` : '/start'

  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  if (auth.status === 'signed-in' && !isSubmitting) {
    return <Navigate to={startPath} replace />
  }

  const onSubmit = form.handleSubmit(async (values) => {
    setFailed(false)
    try {
      await signInWithPassword(values.email, values.password)
      await navigate(startPath, { replace: true })
    } catch {
      setFailed(true)
      form.resetField('password')
      form.setFocus('password')
    }
  })

  return (
    <PlaceholderPage title={copy.title} description={copy.description}>
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex max-w-sm flex-col gap-4">
        {failed ? <FormAlert message={copy.error} /> : null}
        <FormField
          label={authCopy.fields.email}
          type="email"
          autoComplete="email"
          inputMode="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <FormField
          label={authCopy.fields.password}
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? copy.pending : copy.submit}
        </Button>
        <Link
          to="/forgot-password"
          className="inline-flex min-h-11 items-center self-start text-sm text-primary underline underline-offset-4"
        >
          {copy.forgot}
        </Link>
        <p className="text-sm text-muted-foreground">{copy.noAccount}</p>
      </form>
    </PlaceholderPage>
  )
}
