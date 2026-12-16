import { Navigate, Outlet, useLocation, useParams } from 'react-router'
import { CenteredFrame } from '@/components/layout/centered-frame'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { useAuth } from './auth-context'
import { authCopy } from './copy'
import { useAssuranceLevel, useIsPlatformAdmin, useMyOrgs } from './hooks'
import { NotMemberPage, UnavailablePage } from './pages/StatusPages'
import { CurrentOrgContext } from './current-org'
import { isConsoleRole } from './routing'

/*
 * Route guards are UX only (CLAUDE.md §4.2). The database (RLS, is_super_admin() needing aal2,
 * my_orgs()) is the security boundary; these only decide what to show.
 */

export function RequireAuth() {
  const auth = useAuth()
  const location = useLocation()
  switch (auth.status) {
    case 'loading':
      return (
        <CenteredFrame>
          <PageLoading label={authCopy.loading} />
        </CenteredFrame>
      )
    case 'signed-out': {
      if (auth.reason === 'ended') return <Navigate to="/login" replace />
      const next = encodeURIComponent(`${location.pathname}${location.search}`)
      return <Navigate to={`/login?next=${next}`} replace />
    }
    case 'signed-in':
      return <Outlet />
  }
}

export function RequireSuperAdmin() {
  const location = useLocation()
  const admin = useIsPlatformAdmin()
  const aal = useAssuranceLevel()

  if (admin.isPending || aal.isPending)
    return (
      <CenteredFrame>
        <PageLoading label={authCopy.loading} />
      </CenteredFrame>
    )
  if (admin.isError || aal.isError) {
    return (
      <CenteredFrame>
        <PageError
          message={authCopy.loadError}
          retryLabel={authCopy.retry}
          onRetry={() => {
            void admin.refetch()
            void aal.refetch()
          }}
        />
      </CenteredFrame>
    )
  }
  if (!admin.data) return <Navigate to="/start" replace />
  if (aal.data.current !== 'aal2') {
    const next = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/mfa?next=${next}`} replace />
  }
  return <Outlet />
}

export function RequireOrgArea({ area }: { area: 'console' | 'member' }) {
  const { orgSlug } = useParams()
  const orgs = useMyOrgs()
  const admin = useIsPlatformAdmin()

  if (orgs.isPending || admin.isPending)
    return (
      <CenteredFrame>
        <PageLoading label={authCopy.loading} />
      </CenteredFrame>
    )
  if (orgs.isError) {
    return (
      <CenteredFrame>
        <PageError
          message={authCopy.loadError}
          retryLabel={authCopy.retry}
          onRetry={() => void orgs.refetch()}
        />
      </CenteredFrame>
    )
  }

  const org = orgs.data.find((o) => o.slug === orgSlug)
  if (!org && admin.data === true && orgSlug) {
    // Super admin opening a club link: read-only support view (logged), never a club role.
    return <Navigate to={`/admin/open/${encodeURIComponent(orgSlug)}`} replace />
  }
  if (!org) {
    return (
      <CenteredFrame>
        <NotMemberPage />
      </CenteredFrame>
    )
  }
  if (org.status !== 'active') {
    return (
      <CenteredFrame>
        <UnavailablePage />
      </CenteredFrame>
    )
  }
  if (area === 'console' && !isConsoleRole(org.role)) {
    return <Navigate to={`/c/${org.slug}`} replace />
  }
  return (
    <CurrentOrgContext.Provider value={org}>
      <Outlet />
    </CurrentOrgContext.Provider>
  )
}
