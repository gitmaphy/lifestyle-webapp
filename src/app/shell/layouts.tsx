import { Outlet } from 'react-router'
import { CenteredFrame } from '@/components/layout/centered-frame'
import { useCurrentOrg } from '@/features/auth/current-org'
import { useMyOrgs } from '@/features/auth/hooks'
import { orgHomePath } from '@/features/auth/routing'
import { facilityTypeName, useFacilityTypes } from '@/features/facility-types/hooks'
import { ConsoleShell } from './ConsoleShell'
import { MemberShell } from './MemberShell'
import { adminNav, consoleNav, memberNav } from './nav'

export function AdminLayout() {
  return <ConsoleShell areaLabel="Super admin" nav={adminNav()} />
}

export function OrgConsoleLayout() {
  const org = useCurrentOrg()
  const orgs = useMyOrgs()
  const types = useFacilityTypes()
  const options = (orgs.data ?? []).map((o) => ({
    slug: o.slug,
    name: o.name,
    href: orgHomePath(o),
  }))
  return (
    <ConsoleShell
      areaLabel="Club console"
      nav={consoleNav(`/app/${org.slug}`, org.enabledFeatures, (key) =>
        facilityTypeName(types.data, key),
      )}
      orgName={org.name}
      orgOptions={options}
    />
  )
}

export function MemberLayout() {
  const org = useCurrentOrg()
  return <MemberShell clubName={org.name} nav={memberNav(org.slug, org.enabledFeatures)} />
}

/** Frame for public and pre-area pages (sign-in, MFA, club picker). */
export function CenteredLayout() {
  return (
    <CenteredFrame>
      <Outlet />
    </CenteredFrame>
  )
}
