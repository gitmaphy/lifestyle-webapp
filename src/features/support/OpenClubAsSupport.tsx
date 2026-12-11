import { Navigate, useParams } from 'react-router'
import { CenteredFrame } from '@/components/layout/centered-frame'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { authCopy } from '@/features/auth/copy'
import { NotMemberPage } from '@/features/auth/pages/StatusPages'
import { useCompanies } from '@/features/companies/hooks'
import { supportViewPath } from './support-context'

/**
 * A club link opened by the super admin: goes to that club's read-only support view, which is
 * written to the audit log (ADR-011). The super admin never gets a club role from a link.
 */
export function OpenClubAsSupport() {
  const { orgSlug } = useParams()
  const companies = useCompanies()
  if (companies.isPending)
    return (
      <CenteredFrame>
        <PageLoading label={authCopy.loading} />
      </CenteredFrame>
    )
  if (companies.isError)
    return (
      <CenteredFrame>
        <PageError
          message={authCopy.loadError}
          retryLabel={authCopy.retry}
          onRetry={() => void companies.refetch()}
        />
      </CenteredFrame>
    )
  const company = companies.data.find((c) => c.slug === orgSlug)
  if (!company)
    return (
      <CenteredFrame>
        <NotMemberPage />
      </CenteredFrame>
    )
  return <Navigate to={supportViewPath(company.id)} replace />
}
