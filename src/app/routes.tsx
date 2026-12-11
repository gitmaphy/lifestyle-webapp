import { lazy, Suspense } from 'react'
import type { RouteObject } from 'react-router'
import { AdminHomePage } from '@/areas/admin/AdminHomePage'
import { BackupsPage } from '@/areas/admin/BackupsPage'
import { SubscriptionsPage } from '@/areas/admin/SubscriptionsPage'
import { AdminAuditLogPage } from '@/areas/admin/AuditLogPage'
import { AuditLogSettingsPage } from '@/areas/console/settings/AuditLogSettingsPage'
import { CompaniesPage } from '@/areas/admin/CompaniesPage'
import { CompanyUsersPage } from '@/areas/admin/CompanyUsersPage'
import { ConsoleHomePage } from '@/areas/console/ConsoleHomePage'
import { FacilityDetailPage } from '@/areas/console/facilities/FacilityDetailPage'
import { FacilityFeaturePage } from '@/areas/console/facilities/FacilityFeaturePage'
import { BookingRulesSettingsPage } from '@/areas/console/settings/BookingRulesSettingsPage'
import { ConsoleSettingsLayout } from '@/areas/console/settings/ConsoleSettingsLayout'
import { GeneralSettingsPage } from '@/areas/console/settings/GeneralSettingsPage'
import { StaffSettingsPage } from '@/areas/console/settings/StaffSettingsPage'
import { MembersPage } from '@/areas/console/members/MembersPage'
import { PlansPage } from '@/areas/console/members/PlansPage'
import { StaffBookingsPage } from '@/areas/console/bookings/StaffBookingsPage'
import { CheckInPage } from '@/areas/console/check-in/CheckInPage'
import { SessionsPage } from '@/areas/console/sessions/SessionsPage'
import { FeedPage } from '@/areas/console/feed/FeedPage'
import { ReportsPage } from '@/areas/console/reports/ReportsPage'
import { MemberFeedPage } from '@/areas/member/feed/FeedPage'
import { OpenPlaysPage } from '@/areas/member/open-plays/OpenPlaysPage'
import { CoachesPage as ConsoleCoachesPage } from '@/areas/console/coaches/CoachesPage'
import { CoachesPage as MemberCoachesPage } from '@/areas/member/coaches/CoachesPage'
import { BookPage } from '@/areas/member/book/BookPage'
import { ReviewPage } from '@/areas/member/book/ReviewPage'
import { MembershipPage } from '@/areas/member/membership/MembershipPage'
import { MyBookingsPage } from '@/areas/member/bookings/MyBookingsPage'
import { MemberHomePage } from '@/areas/member/MemberHomePage'
import { ComingSoonPage } from '@/components/layout/coming-soon'
import { PageLoading } from '@/components/ui/page-status'
import { RequireAuth, RequireOrgArea, RequireSuperAdmin } from '@/features/auth/guards'
import { ChooseCompanyPage } from '@/features/auth/pages/ChooseCompanyPage'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { MfaPage } from '@/features/auth/pages/MfaPage'
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage'
import { StartPage } from '@/features/auth/pages/StartPage'
import { NoAccessPage } from '@/features/auth/pages/StatusPages'
import { SignedInLayout } from '@/features/auth/SignedInLayout'
import { OpenClubAsSupport } from '@/features/support/OpenClubAsSupport'
import { SupportConsoleLayout } from '@/features/support/SupportConsoleLayout'
import { LandingPage } from './pages/LandingPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RootLayout } from './RootLayout'
import { AdminLayout, CenteredLayout, MemberLayout, OrgConsoleLayout } from './shell/layouts'

/** Component preview with sample data: only in builds made with VITE_ENABLE_UI_KIT=true. */
const UI_KIT_ENABLED = import.meta.env.VITE_ENABLE_UI_KIT === 'true'
const UiKitPage = UI_KIT_ENABLED
  ? lazy(() => import('./pages/UiKitPage').then((m) => ({ default: m.UiKitPage })))
  : null

const soon = 'This part of the app is planned and will be added in a later update.'

function soonPage(title: string) {
  return <ComingSoonPage title={title} description={soon} />
}

/**
 * Route table. Guards are UX only; RLS is the security boundary (CLAUDE.md §4.2).
 * `orgSlug` from the URL is never trusted: the company comes from my_orgs() for this user.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      {
        element: <CenteredLayout />,
        children: [
          { path: '/', element: <LandingPage /> },
          { path: '/login', element: <LoginPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
          { path: '/reset-password', element: <ResetPasswordPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      ...(UiKitPage
        ? [
            {
              path: '/ui-kit',
              element: (
                <Suspense fallback={<PageLoading label="Loading…" />}>
                  <UiKitPage />
                </Suspense>
              ),
            },
          ]
        : []),
      {
        element: <RequireAuth />,
        children: [
          {
            element: <CenteredLayout />,
            children: [
              {
                element: <SignedInLayout />,
                children: [
                  { path: '/start', element: <StartPage /> },
                  { path: '/mfa', element: <MfaPage /> },
                  { path: '/choose-company', element: <ChooseCompanyPage /> },
                  { path: '/no-access', element: <NoAccessPage /> },
                ],
              },
            ],
          },
          {
            element: <RequireSuperAdmin />,
            children: [
              {
                path: '/admin',
                element: <AdminLayout />,
                children: [
                  { index: true, element: <AdminHomePage /> },
                  { path: 'companies', element: <CompaniesPage /> },
                  { path: 'companies/:orgId/users', element: <CompanyUsersPage /> },
                  { path: 'audit-log', element: <AdminAuditLogPage /> },
                  { path: 'subscriptions', element: <SubscriptionsPage /> },
                  { path: 'backups', element: <BackupsPage /> },
                  { path: '*', element: soonPage('Page not found') },
                ],
              },
            ],
          },
          {
            element: <RequireSuperAdmin />,
            children: [
              { path: '/admin/open/:orgSlug', element: <OpenClubAsSupport /> },
              {
                path: '/admin/companies/:orgId/support',
                element: <SupportConsoleLayout />,
                children: [
                  { index: true, element: <ConsoleHomePage /> },
                  { path: 'bookings', element: soonPage('Bookings') },
                  { path: 'check-in', element: <CheckInPage /> },
                  { path: 'coaches', element: <ConsoleCoachesPage /> },
                  { path: 'sessions', element: <SessionsPage /> },
                  { path: 'feed', element: <FeedPage /> },
                  { path: 'reports', element: <ReportsPage /> },
                  { path: 'facilities/:facilityType', element: <FacilityFeaturePage /> },
                  { path: 'facilities/:facilityType/:facilityId', element: <FacilityDetailPage /> },
                  { path: 'members', element: <MembersPage /> },
                  { path: 'members/plans', element: <PlansPage /> },
                  {
                    path: 'settings',
                    element: <ConsoleSettingsLayout />,
                    children: [
                      { index: true, element: <GeneralSettingsPage /> },
                      { path: 'booking', element: <BookingRulesSettingsPage /> },
                      { path: 'staff', element: <StaffSettingsPage /> },
                      { path: 'audit-log', element: <AuditLogSettingsPage /> },
                    ],
                  },
                  { path: '*', element: soonPage('Page not found') },
                ],
              },
            ],
          },
          {
            path: '/app/:orgSlug',
            element: <RequireOrgArea area="console" />,
            children: [
              {
                element: <OrgConsoleLayout />,
                children: [
                  { index: true, element: <ConsoleHomePage /> },
                  { path: 'bookings', element: <StaffBookingsPage /> },
                  { path: 'check-in', element: <CheckInPage /> },
                  { path: 'coaches', element: <ConsoleCoachesPage /> },
                  { path: 'sessions', element: <SessionsPage /> },
                  { path: 'feed', element: <FeedPage /> },
                  { path: 'reports', element: <ReportsPage /> },
                  { path: 'facilities/:facilityType', element: <FacilityFeaturePage /> },
                  { path: 'facilities/:facilityType/:facilityId', element: <FacilityDetailPage /> },
                  { path: 'members', element: <MembersPage /> },
                  { path: 'members/plans', element: <PlansPage /> },
                  {
                    path: 'settings',
                    element: <ConsoleSettingsLayout />,
                    children: [
                      { index: true, element: <GeneralSettingsPage /> },
                      { path: 'booking', element: <BookingRulesSettingsPage /> },
                      { path: 'staff', element: <StaffSettingsPage /> },
                      { path: 'audit-log', element: <AuditLogSettingsPage /> },
                    ],
                  },
                  { path: '*', element: soonPage('Page not found') },
                ],
              },
            ],
          },
          {
            path: '/c/:orgSlug',
            element: <RequireOrgArea area="member" />,
            children: [
              {
                element: <MemberLayout />,
                children: [
                  { index: true, element: <MemberHomePage /> },
                  { path: 'book', element: <BookPage /> },
                  { path: 'book/review', element: <ReviewPage /> },
                  { path: 'coaches', element: <MemberCoachesPage /> },
                  { path: 'open-plays', element: <OpenPlaysPage /> },
                  { path: 'feed', element: <MemberFeedPage /> },
                  { path: 'bookings', element: <MyBookingsPage /> },
                  { path: 'membership', element: <MembershipPage /> },
                  { path: 'profile', element: soonPage('Profile') },
                  { path: '*', element: soonPage('Page not found') },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]
