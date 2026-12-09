import { createContext, useContext } from 'react'
import { useCurrentOrg } from '@/features/auth/current-org'

/** True inside the super admin's read-only support view of a company console (ADR-011). */
export const SupportViewContext = createContext(false)

export function useIsSupportView(): boolean {
  return useContext(SupportViewContext)
}

/** Base path of the company console: `/app/:slug`, or the support view's own path. */
export const ConsoleBasePathContext = createContext<string | null>(null)

export function useConsoleBasePath(): string {
  const org = useCurrentOrg()
  return useContext(ConsoleBasePathContext) ?? `/app/${org.slug}`
}

export function supportViewPath(orgId: string): string {
  return `/admin/companies/${orgId}/support`
}
