import { ArrowLeft, Pencil, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { AppPage } from '@/components/layout/page'
import { Button } from '@/components/ui/button'
import { buttonVariants } from '@/components/ui/button-variants'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { useCompanies } from '@/features/companies/hooks'
import { AddUserPanel } from '@/features/company-users/components/AddUserPanel'
import { EditUserPanel } from '@/features/company-users/components/EditUserPanel'
import { OrgUsersTable } from '@/features/company-users/components/OrgUsersTable'
import { UsageSummary } from '@/features/company-users/components/UsageSummary'
import { useOrgUsage, useOrgUsers, useSupportVisit } from '@/features/company-users/hooks'
import { cn } from '@/lib/utils'

type PanelState = { mode: 'closed' } | { mode: 'add' } | { mode: 'edit'; userId: string }

/**
 * Super admin → a company's users (session 007, ADR-005). Opening this page logs a support visit
 * (ADR-011), which is what lets the super admin see the company's names and emails.
 */
export function CompanyUsersPage() {
  const { orgId = '' } = useParams()
  const companies = useCompanies()
  const company = companies.data?.find((c) => c.id === orgId)
  const visit = useSupportVisit(orgId, 'Manage company users', company !== undefined)
  const users = useOrgUsers(orgId, visit.isSuccess)
  const usage = useOrgUsage(orgId, company !== undefined)
  const [panel, setPanel] = useState<PanelState>({ mode: 'closed' })

  const back = (
    <Link to="/admin/companies" className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
      <ArrowLeft aria-hidden="true" />
      All companies
    </Link>
  )

  if (companies.isPending) {
    return (
      <AppPage title="Company users">
        <Skeleton className="h-40 w-full" />
      </AppPage>
    )
  }
  if (companies.isError || !company) {
    return (
      <AppPage title="Company not found" actions={back}>
        <Card>
          {companies.isError ? (
            <ErrorState
              message="Couldn’t load companies."
              onRetry={() => void companies.refetch()}
            />
          ) : (
            <EmptyState
              title="This company doesn’t exist"
              description="It may have been removed. Go back to the company list."
            />
          )}
        </Card>
      </AppPage>
    )
  }

  const maxUsers = usage.data?.max ?? company.maxUsers
  const editing =
    panel.mode === 'edit' ? users.data?.find((u) => u.userId === panel.userId) : undefined

  return (
    <AppPage
      title={`${company.name} users`}
      subtitle="Opening this page is recorded in the company’s audit log."
      actions={
        <>
          {back}
          <Button
            onClick={() => {
              setPanel({ mode: 'add' })
            }}
          >
            <UserPlus aria-hidden="true" />
            Add person
          </Button>
        </>
      }
    >
      <Card>
        <CardHeader title="User limit" />
        {usage.isPending ? (
          <Skeleton className="h-10 w-full" />
        ) : usage.isError ? (
          <ErrorState
            message="Couldn’t load the user limit."
            onRetry={() => void usage.refetch()}
          />
        ) : (
          <UsageSummary usage={usage.data} />
        )}
      </Card>

      <Card>
        <CardHeader title="People" />
        {visit.isError ? (
          <ErrorState
            message="Couldn’t open a support visit, so people can’t be shown."
            onRetry={() => void visit.refetch()}
          />
        ) : users.isPending ? (
          <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading people">
            <Skeleton className="h-11 w-64" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : users.isError ? (
          <ErrorState
            message="Couldn’t load people."
            onRetry={() => void visit.refetch().then(() => users.refetch())}
          />
        ) : users.data.length === 0 ? (
          <EmptyState
            title="No people yet"
            description="Add the club’s owner first, then its staff, coaches and members."
            action={
              <Button
                onClick={() => {
                  setPanel({ mode: 'add' })
                }}
              >
                Add person
              </Button>
            }
          />
        ) : (
          <OrgUsersTable
            users={users.data}
            showEmail
            rowActions={(u) => (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Edit ${u.fullName ?? u.email ?? 'person'}`}
                onClick={() => {
                  setPanel({ mode: 'edit', userId: u.userId })
                }}
              >
                <Pencil aria-hidden="true" />
                Edit
              </Button>
            )}
          />
        )}
      </Card>

      {panel.mode === 'add' ? (
        <AddUserPanel
          orgId={orgId}
          companyName={company.name}
          maxUsers={maxUsers}
          onClose={() => {
            setPanel({ mode: 'closed' })
          }}
        />
      ) : null}
      {editing ? (
        <EditUserPanel
          key={editing.userId}
          orgId={orgId}
          user={editing}
          maxUsers={maxUsers}
          onClose={() => {
            setPanel({ mode: 'closed' })
          }}
        />
      ) : null}
    </AppPage>
  )
}
