import { Link } from 'react-router'
import { PlaceholderPage } from '@/app/PlaceholderPage'
import { PageError, PageLoading } from '@/components/ui/page-status'
import { authCopy } from '../copy'
import { useMyOrgs } from '../hooks'
import { isConsoleRole, orgHomePath } from '../routing'

const copy = authCopy.chooseCompany

export function ChooseCompanyPage() {
  const orgs = useMyOrgs()
  if (orgs.isPending) return <PageLoading label={authCopy.loading} />
  if (orgs.isError) {
    return (
      <PageError
        message={authCopy.loadError}
        retryLabel={authCopy.retry}
        onRetry={() => void orgs.refetch()}
      />
    )
  }

  return (
    <PlaceholderPage title={copy.title} description={copy.description}>
      <ul className="flex max-w-md flex-col gap-2">
        {orgs.data.map((org) => (
          <li key={org.orgId}>
            <Link
              to={orgHomePath(org)}
              className="flex min-h-11 flex-col justify-center rounded-md border border-border-strong px-4 py-2 hover:bg-foreground/5"
            >
              <span className="font-medium">{org.name}</span>
              <span className="text-sm text-muted-foreground">
                {isConsoleRole(org.role) ? copy.console : copy.member}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </PlaceholderPage>
  )
}
