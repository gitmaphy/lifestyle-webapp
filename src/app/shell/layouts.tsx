import { Outlet } from 'react-router'
import { CenteredFrame } from '@/components/layout/centered-frame'
import { useCurrentOrg } from '@/features/auth/current-org'
import { useMyOrgs } from '@/features/auth/hooks'
import { orgHomePath } from '@/features/auth/routing'
import { NotificationsBell } from '@/features/notifications/components/NotificationsBell'
import { SubscriptionBanner } from '@/features/subscriptions/components/SubscriptionBanner'
import { BrandScope } from '@/features/org-settings/BrandScope'
import { useOrgSettings } from '@/features/org-settings/hooks'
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
    <>
      <BrandScope orgId={org.orgId} />
      <ConsoleShell
        areaLabel="Club console"
        nav={consoleNav(
          `/app/${org.slug}`,
          org.enabledFeatures,
          (key) => facilityTypeName(types.data, key),
          org.role === 'owner' || org.role === 'admin',
        )}
        orgName={org.name}
        orgOptions={options}
        banner={
          <SubscriptionBanner
            orgId={org.orgId}
            enabled={org.role === 'owner' || org.role === 'admin'}
          />
        }
        notifications={
          <NotificationsBell
            orgId={org.orgId}
            timeZone={org.timezone}
            bookingsHref={`/app/${org.slug}/bookings`}
          />
        }
      />
    </>
  )
}

export function MemberLayout() {
  const org = useCurrentOrg()
  const settings = useOrgSettings(org.orgId)
  return (
    <>
      <BrandScope orgId={org.orgId} />
      <MemberShell
        clubName={org.name}
        logoUrl={settings.data?.logoUrl ?? null}
        nav={memberNav(org.slug, org.enabledFeatures)}
        notifications={
          <NotificationsBell
            orgId={org.orgId}
            timeZone={org.timezone}
            bookingsHref={`/c/${org.slug}/bookings`}
            membershipHref={`/c/${org.slug}/membership`}
            sessionsHref={`/c/${org.slug}/open-plays`}
          />
        }
      />
    </>
  )
}

/** Frame for public and pre-area pages (sign-in, MFA, club picker). */
export function CenteredLayout() {
  return (
    <CenteredFrame>
      <Outlet />
    </CenteredFrame>
  )
}
