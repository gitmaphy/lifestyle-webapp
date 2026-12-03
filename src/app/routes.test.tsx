import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/features/auth/api'
import type { MyOrg } from '@/features/auth/routing'
import { fakeSession, renderApp } from '@/test/render-app'

vi.mock('@/features/auth/api', () => ({
  getSession: vi.fn(),
  onAuthChange: vi.fn(() => () => undefined),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  sendPasswordReset: vi.fn(),
  updatePassword: vi.fn(),
  isPlatformAdmin: vi.fn(),
  fetchMyOrgs: vi.fn(),
  getAssuranceLevel: vi.fn(),
  startTotpEnrolment: vi.fn(),
  getVerifiedTotpFactorId: vi.fn(),
  verifyTotp: vi.fn(),
}))

const mocked = vi.mocked(api)

const clubA: MyOrg = {
  orgId: 'org-a',
  slug: 'club-a',
  name: 'Club A',
  status: 'active',
  timezone: 'Asia/Manila',
  currency: 'PHP',
  role: 'member',
  enabledFeatures: ['tennis'],
}

function signedInAs({ orgs = [] as MyOrg[], admin = false, aal = 'aal1' as 'aal1' | 'aal2' }) {
  mocked.getSession.mockResolvedValue(fakeSession())
  mocked.fetchMyOrgs.mockResolvedValue(orgs)
  mocked.isPlatformAdmin.mockResolvedValue(admin)
  mocked.getAssuranceLevel.mockResolvedValue({ current: aal, next: aal })
}

beforeEach(() => {
  mocked.getSession.mockResolvedValue(null)
})

describe('public routes', () => {
  it.each([
    ['/', 'Lifestyle Club'],
    ['/login', 'Sign in'],
    ['/forgot-password', 'Reset your password'],
    ['/does-not-exist', 'Page not found'],
  ])('renders %s with heading "%s"', async (path, heading) => {
    renderApp(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('renders exactly one main landmark and a skip link', async () => {
    renderApp('/')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main',
    )
  })

  it('sets a descriptive document title', async () => {
    renderApp('/does-not-exist')
    await screen.findByRole('heading', { level: 1 })
    expect(document.title).toBe('Page not found · Lifestyle Club')
  })

  it('tells someone with an expired reset link to request a new one', async () => {
    renderApp('/reset-password')
    expect(await screen.findByRole('alert')).toHaveTextContent(/expired/i)
  })
})

describe('guards', () => {
  it.each(['/admin', '/app/club-a', '/c/club-a', '/start'])(
    'sends a signed-out visitor from %s to sign in, remembering the page',
    async (path) => {
      const { router } = renderApp(path)
      await screen.findByRole('heading', { level: 1, name: 'Sign in' })
      expect(router.state.location.pathname).toBe('/login')
      expect(router.state.location.search).toBe(`?next=${encodeURIComponent(path)}`)
    },
  )

  it('shows a member their club in the member app', async () => {
    signedInAs({ orgs: [clubA] })
    renderApp('/c/club-a')
    expect(await screen.findByRole('heading', { level: 1, name: 'Club A' })).toBeInTheDocument()
  })

  it('moves a member who opens the console to the member app', async () => {
    signedInAs({ orgs: [clubA] })
    const { router } = renderApp('/app/club-a')
    await screen.findByRole('heading', { level: 1, name: 'Club A' })
    expect(router.state.location.pathname).toBe('/c/club-a')
  })

  it('lets staff into the console', async () => {
    signedInAs({ orgs: [{ ...clubA, role: 'staff' }] })
    renderApp('/app/club-a')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Club A console' }),
    ).toBeInTheDocument()
  })

  it('refuses a club the user does not belong to', async () => {
    signedInAs({ orgs: [clubA] })
    renderApp('/c/club-b')
    expect(
      await screen.findByRole('heading', { name: 'You don’t have access to this club' }),
    ).toBeInTheDocument()
  })

  it('shows the neutral page for a suspended club', async () => {
    signedInAs({ orgs: [{ ...clubA, status: 'suspended' }] })
    renderApp('/c/club-a')
    expect(
      await screen.findByRole('heading', { name: 'This club is temporarily unavailable' }),
    ).toBeInTheDocument()
  })

  it('keeps a non-admin out of /admin', async () => {
    signedInAs({ orgs: [clubA] })
    const { router } = renderApp('/admin')
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/c/club-a')
    })
  })

  it('sends a super admin without MFA to the MFA step', async () => {
    signedInAs({ admin: true, aal: 'aal1' })
    mocked.getVerifiedTotpFactorId.mockResolvedValue('factor-1')
    const { router } = renderApp('/admin')
    await screen.findByRole('heading', { name: 'Enter your sign-in code' })
    expect(router.state.location.pathname).toBe('/mfa')
  })

  it('lets a super admin with MFA into /admin', async () => {
    signedInAs({ admin: true, aal: 'aal2' })
    renderApp('/admin')
    expect(await screen.findByRole('heading', { name: 'Super admin console' })).toBeInTheDocument()
  })

  it('offers a picker to a user in two clubs', async () => {
    signedInAs({
      orgs: [clubA, { ...clubA, orgId: 'org-b', slug: 'club-b', name: 'Club B', role: 'staff' }],
    })
    renderApp('/start')
    expect(await screen.findByRole('heading', { name: 'Choose a club' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Club B/ })).toHaveAttribute('href', '/app/club-b')
  })

  it('follows a safe deep link after sign-in', async () => {
    signedInAs({ orgs: [clubA] })
    const { router } = renderApp('/start?next=%2Fc%2Fclub-a%2Fbook')
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/c/club-a/book')
    })
  })

  it('ignores an external deep link', async () => {
    signedInAs({ orgs: [clubA] })
    const { router } = renderApp('/start?next=https%3A%2F%2Fevil.example')
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/c/club-a')
    })
  })

  it('asks an account with two-step sign-in for a code before resetting the password', async () => {
    signedInAs({ admin: true })
    mocked.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal2' })
    renderApp('/reset-password')
    expect(await screen.findByRole('link', { name: 'Enter sign-in code' })).toHaveAttribute(
      'href',
      '/mfa?next=%2Freset-password',
    )
  })

  it('does not offer MFA set-up to someone who is not a super admin', async () => {
    signedInAs({ orgs: [clubA] })
    mocked.getVerifiedTotpFactorId.mockResolvedValue(null)
    const { router } = renderApp('/mfa')
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/c/club-a')
    })
    expect(mocked.startTotpEnrolment).not.toHaveBeenCalled()
  })
})

describe('sign out', () => {
  it('returns to sign-in without remembering the last page', async () => {
    signedInAs({ orgs: [clubA] })
    let announce: Parameters<typeof api.onAuthChange>[0] = () => undefined
    mocked.onAuthChange.mockImplementation((callback) => {
      announce = callback
      return () => undefined
    })
    mocked.signOut.mockImplementation(() => {
      announce('SIGNED_OUT', null)
      return Promise.resolve()
    })
    const { router } = renderApp('/c/club-a')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Account menu' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    expect(router.state.location.search).toBe('')
  })

  it('says so when signing out fails', async () => {
    signedInAs({ orgs: [clubA] })
    mocked.signOut.mockRejectedValue(new Error('offline'))
    renderApp('/c/club-a')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Account menu' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    expect(
      await screen.findByText('We couldn’t sign you out. Check your connection and try again.'),
    ).toBeInTheDocument()
  })
})

function staffLink(): HTMLElement {
  const [first] = screen.getAllByRole('link', { name: 'Staff & roles' })
  if (!first) throw new Error('Staff & roles link not found')
  return first
}

describe('settings', () => {
  it('asks before leaving with unsaved changes, and stays when asked', async () => {
    signedInAs({ orgs: [{ ...clubA, role: 'owner' }] })
    const { router } = renderApp('/app/club-a/settings')
    const user = userEvent.setup()
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Theme' }), 'dark')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()

    await user.click(staffLink())
    expect(await screen.findByRole('dialog', { name: 'Leave without saving?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Stay on page' }))
    expect(router.state.location.pathname).toBe('/app/club-a/settings')

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(staffLink())
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Staff & roles' }),
    ).toBeInTheDocument()
  })

  it('frames guard pages with a main landmark', async () => {
    signedInAs({ orgs: [{ ...clubA, status: 'suspended' }] })
    renderApp('/c/club-a')
    await screen.findByRole('heading', { name: 'This club is temporarily unavailable' })
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })
})
