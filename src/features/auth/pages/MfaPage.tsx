import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { FormAlert, PageError, PageLoading } from '@/components/ui/page-status'
import { authCopy } from '../copy'
import {
  useAssuranceLevel,
  useIsPlatformAdmin,
  useStartTotpEnrolment,
  useVerifiedTotpFactor,
  useVerifyTotp,
} from '../hooks'
import { safeNextPath } from '../routing'
import { totpCodeSchema, type TotpCodeValues } from '../schemas'

const copy = authCopy.mfa

/**
 * Two-step sign-in. Set-up is offered only to super admins (CLAUDE.md §7.1; owners [Confirm]).
 * Anyone who already has a verified factor can enter a code (for example before a password reset).
 */
export function MfaPage() {
  const admin = useIsPlatformAdmin()
  const aal = useAssuranceLevel()
  const existing = useVerifiedTotpFactor()
  const mayEnrol = admin.data === true
  const needsEnrolment = mayEnrol && existing.isSuccess && existing.data === null
  const enrolment = useStartTotpEnrolment(needsEnrolment)

  if (admin.isPending || aal.isPending || existing.isPending) {
    return <PageLoading label={authCopy.loading} />
  }
  if (admin.isError || aal.isError || existing.isError || enrolment.isError) {
    return (
      <PageError
        message={copy.loadError}
        retryLabel={authCopy.retry}
        onRetry={() => {
          void admin.refetch()
          void aal.refetch()
          void existing.refetch()
          if (needsEnrolment) void enrolment.refetch()
        }}
      />
    )
  }

  // Already verified this session, or nothing to verify and not allowed to set up.
  if (aal.data.current === 'aal2' || (!existing.data && !mayEnrol)) {
    return <Navigate to="/start" replace />
  }

  if (existing.data) {
    return (
      <PlaceholderPage title={copy.verifyTitle} description={copy.verifyDescription}>
        <CodeForm factorId={existing.data} />
      </PlaceholderPage>
    )
  }

  if (!enrolment.data) return <PageLoading label={authCopy.loading} />

  return (
    <PlaceholderPage title={copy.enrolTitle} description={copy.enrolDescription}>
      <img
        src={enrolment.data.qrCode}
        alt="QR code to add Lifestyle Club to your authenticator app"
        width={200}
        height={200}
        className="rounded-md bg-white p-2"
      />
      <div>
        <p className="text-sm text-muted-foreground">{copy.secretLabel}</p>
        <code className="text-sm break-all" data-testid="totp-secret">
          {enrolment.data.secret}
        </code>
      </div>
      <CodeForm factorId={enrolment.data.factorId} />
    </PlaceholderPage>
  )
}

function CodeForm({ factorId }: { factorId: string }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNextPath(params.get('next'))
  const verify = useVerifyTotp()
  const form = useForm<TotpCodeValues>({
    resolver: zodResolver(totpCodeSchema),
    defaultValues: { code: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async ({ code }) => {
    try {
      await verify.mutateAsync({ factorId, code })
      await navigate(next ? `/start?next=${encodeURIComponent(next)}` : '/start', {
        replace: true,
      })
    } catch {
      form.resetField('code')
      form.setFocus('code')
    }
  })

  return (
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex max-w-sm flex-col gap-4">
      {verify.isError ? <FormAlert message={copy.error} /> : null}
      <FormField
        label={copy.codeLabel}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        error={errors.code?.message}
        {...form.register('code')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? copy.pending : copy.submit}
      </Button>
    </form>
  )
}
