import { createContext, useContext } from 'react'
import type { MyOrg } from './routing'

export const CurrentOrgContext = createContext<MyOrg | null>(null)

/** The company for the current /app/:orgSlug or /c/:orgSlug route. */
export function useCurrentOrg(): MyOrg {
  const org = useContext(CurrentOrgContext)
  if (!org) throw new Error('useCurrentOrg must be used below <RequireOrgArea>')
  return org
}
