import type { RouteObject } from 'react-router'
import { AdminHomePage } from '@/areas/admin/AdminHomePage'
import { ConsoleHomePage } from '@/areas/console/ConsoleHomePage'
import { MemberHomePage } from '@/areas/member/MemberHomePage'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RootLayout } from './RootLayout'

/**
 * Route table. Guards are UX only and arrive in session 003; RLS is the security boundary.
 * `orgSlug` from the URL is never trusted for access decisions.
 */
export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/admin/*', element: <AdminHomePage /> },
      { path: '/app/:orgSlug/*', element: <ConsoleHomePage /> },
      { path: '/c/:orgSlug/*', element: <MemberHomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
