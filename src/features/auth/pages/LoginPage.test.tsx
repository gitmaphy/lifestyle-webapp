import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/features/auth/api'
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

beforeEach(() => {
  mocked.getSession.mockResolvedValue(null)
})

async function fill(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(await screen.findByLabelText('Email'), email)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  return user
}

describe('LoginPage', () => {
  it('has no sign-up option (only the super admin adds users)', async () => {
    renderApp('/login')
    await screen.findByRole('heading', { name: 'Sign in' })
    expect(screen.queryByRole('link', { name: /sign up|create account/i })).toBeNull()
    expect(screen.getByText(/Ask your club to add you/)).toBeInTheDocument()
  })

  it('shows inline errors linked to the fields', async () => {
    renderApp('/login')
    await fill('not-an-email', '')
    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Enter a valid email address.')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
    expect(mocked.signInWithPassword).not.toHaveBeenCalled()
  })

  it('shows one generic message when sign-in fails', async () => {
    mocked.signInWithPassword.mockRejectedValue(new Error('Invalid login credentials'))
    renderApp('/login')
    await fill('member@example.test', 'WrongPassword1')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That email and password don’t match. Check them and try again.',
    )
    expect(screen.getByLabelText('Password')).toHaveValue('')
  })

  it('signs in and continues to the start page with the remembered link', async () => {
    // Simulate Supabase announcing the new session, as the real client does.
    let announce: Parameters<typeof api.onAuthChange>[0] = () => undefined
    mocked.onAuthChange.mockImplementation((callback) => {
      announce = callback
      return () => undefined
    })
    mocked.signInWithPassword.mockImplementation(() => {
      announce('SIGNED_IN', fakeSession())
      return Promise.resolve()
    })
    mocked.isPlatformAdmin.mockResolvedValue(false)
    mocked.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
    mocked.fetchMyOrgs.mockResolvedValue([
      {
        orgId: 'org-a',
        slug: 'club-a',
        name: 'Club A',
        status: 'active',
        timezone: 'Asia/Manila',
        currency: 'PHP',
        role: 'member',
        enabledFeatures: [],
      },
    ])
    const { router } = renderApp('/login?next=%2Fc%2Fclub-a')
    await fill('member@example.test', 'RightPassword1')
    expect(mocked.signInWithPassword).toHaveBeenCalledWith('member@example.test', 'RightPassword1')
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/c/club-a')
    })
  })
})
