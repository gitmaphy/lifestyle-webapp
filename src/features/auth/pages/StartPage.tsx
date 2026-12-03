import { Navigate, useSearchParams } from 'react-router'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { authCopy } from '../copy'
import { useAssuranceLevel, useIsPlatformAdmin, useMyOrgs } from '../hooks'
import { resolveHomePath, safeNextPath } from '../routing'

/** Sends a signed-in user to the right area (CLAUDE.md §4.2). */
export function StartPage() {
  const [params] = useSearchParams()
  const admin = useIsPlatformAdmin()
  const aal = useAssuranceLevel()
  const orgs = useMyOrgs()

  if (admin.isPending || aal.isPending || orgs.isPending) {
    return <PageLoading label={authCopy.loading} />
  }
  if (admin.isError || aal.isError || orgs.isError) {
    return (
      <PageError
        message={authCopy.loadError}
        retryLabel={authCopy.retry}
        onRetry={() => {
          void admin.refetch()
          void aal.refetch()
          void orgs.refetch()
        }}
      />
    )
  }

  const home = resolveHomePath({
    isPlatformAdmin: admin.data,
    aal: aal.data.current,
    orgs: orgs.data,
  })
  const next = safeNextPath(params.get('next'))
  // A super admin must finish MFA first; the deep link is carried through the MFA step.
  if (home === '/mfa') {
    return <Navigate to={next ? `/mfa?next=${encodeURIComponent(next)}` : '/mfa'} replace />
  }
  return <Navigate to={next ?? home} replace />
}
