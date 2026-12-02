import type { RouteObject } from 'react-router'
import { AdminHomePage } from '@/areas/admin/AdminHomePage'
import { ConsoleHomePage } from '@/areas/console/ConsoleHomePage'
import { MemberHomePage } from '@/areas/member/MemberHomePage'
import { RequireAuth, RequireOrgArea, RequireSuperAdmin } from '@/features/auth/guards'
import { ChooseCompanyPage } from '@/features/auth/pages/ChooseCompanyPage'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { MfaPage } from '@/features/auth/pages/MfaPage'
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage'
import { StartPage } from '@/features/auth/pages/StartPage'
import { NoAccessPage } from '@/features/auth/pages/StatusPages'
import { SignedInLayout } from '@/features/auth/SignedInLayout'
import { LandingPage } from './pages/LandingPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RootLayout } from './RootLayout'

/**
 * Route table. Guards are UX only; RLS is the security boundary (CLAUDE.md §4.2).
 * `orgSlug` from the URL is never trusted: the company comes from my_orgs() for this user.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <SignedInLayout />,
            children: [
              { path: '/start', element: <StartPage /> },
              { path: '/mfa', element: <MfaPage /> },
              { path: '/choose-company', element: <ChooseCompanyPage /> },
              { path: '/no-access', element: <NoAccessPage /> },
              {
                element: <RequireSuperAdmin />,
                children: [{ path: '/admin/*', element: <AdminHomePage /> }],
              },
              {
                element: <RequireOrgArea area="console" />,
                children: [{ path: '/app/:orgSlug/*', element: <ConsoleHomePage /> }],
              },
              {
                element: <RequireOrgArea area="member" />,
                children: [{ path: '/c/:orgSlug/*', element: <MemberHomePage /> }],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
