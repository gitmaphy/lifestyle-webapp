import { Eye } from 'lucide-react'
import { Link, Outlet, useParams } from 'react-router'
import { ConsoleShell } from '@/app/shell/ConsoleShell'
import { consoleNav } from '@/app/shell/nav'
import { CenteredFrame } from '@/components/layout/centered-frame'
import { buttonVariants } from '@/components/ui/button-variants'
import { PageLoading } from '@/components/ui/page-status'
import { ErrorState } from '@/components/ui/states'
import { CurrentOrgContext } from '@/features/auth/current-org'
import type { MyOrg } from '@/features/auth/routing'
import { useCompanies } from '@/features/companies/hooks'
import { useSupportVisit } from '@/features/company-users/hooks'
import { BrandScope } from '@/features/org-settings/BrandScope'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { ConsoleBasePathContext, SupportViewContext, supportViewPath } from './support-context'

/**
 * Super admin → read-only view of a company console (ADR-011). Each opening is written to the
 * audit log before anything about the company's people is shown; the database refuses writes.
 */
export function SupportConsoleLayout() {
  const { orgId = '' } = useParams()
  const companies = useCompanies()
  const types = useFacilityTypes()
  const company = companies.data?.find((c) => c.id === orgId)
  const visit = useSupportVisit(orgId, 'Support view', company !== undefined)

  if (companies.isPending || (company && visit.isPending)) {
    return <PageLoading label="Opening support view…" />
  }
  if (companies.isError || !company || visit.isError) {
    return (
      <CenteredFrame>
        <div className="flex flex-col items-center gap-4">
          <ErrorState
            message={
              company
                ? 'Couldn’t record the support visit, so the club can’t be opened.'
                : 'This company couldn’t be found.'
            }
            onRetry={() => void (company ? visit.refetch() : companies.refetch())}
          />
          <Link to="/admin/companies" className={buttonVariants({ variant: 'outline' })}>
            Back to companies
          </Link>
        </div>
      </CenteredFrame>
    )
  }

  const base = supportViewPath(company.id)
  // Shown with owner-level views so support sees what the club sees; every write is refused by
  // the database because the super admin is not a member of the company.
  const org: MyOrg = {
    orgId: company.id,
    slug: company.slug,
    name: company.name,
    status: company.status,
    timezone: company.timezone,
    currency: company.currency,
    role: 'owner',
    enabledFeatures: company.enabledFeatures,
  }

  return (
    <SupportViewContext.Provider value>
      <ConsoleBasePathContext.Provider value={base}>
        <CurrentOrgContext.Provider value={org}>
          <BrandScope orgId={org.orgId} />
          <ConsoleShell
            areaLabel="Support view"
            nav={consoleNav(base, org.enabledFeatures, (key) => facilityTypeName(types.data, key))}
            orgName={`${company.name} (support view)`}
            banner={
              <div
                role="note"
                className="flex flex-wrap items-center gap-3 border-b border-border bg-warning-soft px-4 py-2 text-sm text-foreground sm:px-6"
              >
                <Eye aria-hidden="true" className="size-4 text-warning" />
                <span className="flex-1">
                  <strong className="font-semibold">Support view, read only.</strong> This visit is
                  recorded in the club’s audit log.
                </span>
                <Link
                  to="/admin/companies"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  Leave support view
                </Link>
              </div>
            }
          >
            <Outlet />
          </ConsoleShell>
        </CurrentOrgContext.Provider>
      </ConsoleBasePathContext.Provider>
    </SupportViewContext.Provider>
  )
}
