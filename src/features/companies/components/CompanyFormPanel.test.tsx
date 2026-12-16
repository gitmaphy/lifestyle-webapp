import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { GENERIC_CONFIG } from '@/features/facility-types/config'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Company } from '../api'
import { CompanyFormPanel } from './CompanyFormPanel'

const api = vi.hoisted(() => ({
  upsertCompany: vi.fn<(input: unknown) => Promise<string>>(),
  setCompanyStatus: vi.fn<(id: string, status: string) => Promise<void>>(),
}))

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>()
  return { ...actual, upsertCompany: api.upsertCompany, setCompanyStatus: api.setCompanyStatus }
})

const types = [
  { key: 'gym', name: 'Gym', config: GENERIC_CONFIG },
  { key: 'tennis', name: 'Tennis', config: GENERIC_CONFIG },
  { key: 'pickleball', name: 'Pickleball', config: GENERIC_CONFIG },
]

const clubA: Company = {
  id: 'org-a',
  slug: 'club-a',
  name: 'Club A',
  status: 'active',
  paidUntil: null,
  timezone: 'Asia/Manila',
  currency: 'PHP',
  maxUsers: 20,
  usersUsed: 12,
  maxCoaches: null,
  coachesUsed: 0,
  maxCourts: null,
  courtsUsed: 0,
  maxLessonTypes: null,
  lessonTypesUsed: 0,
  enabledFeatures: ['tennis'],
  version: '2026-12-09T00:00:00+00:00',
}

const timezones = ['Asia/Manila', 'Asia/Singapore', 'UTC']

function renderPanel(company: Company | null, onOpenChange = vi.fn()) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  // A data router, because the panel guards unsaved changes with useBlocker.
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <CompanyFormPanel
          open
          onOpenChange={onOpenChange}
          company={company}
          facilityTypes={types}
          timezones={timezones}
        />
      ),
    },
  ])
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { onOpenChange }
}

beforeEach(() => {
  api.upsertCompany.mockReset()
  api.setCompanyStatus.mockReset()
})

describe('CompanyFormPanel — create', () => {
  it('shows inline errors and does not save an empty form', async () => {
    renderPanel(null)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Create company' }))
    expect(await screen.findByText('Enter the company name.')).toBeInTheDocument()
    expect(screen.getByLabelText('Company name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText(/Web address/)).toHaveAttribute('aria-invalid', 'true')
    expect(api.upsertCompany).not.toHaveBeenCalled()
  })

  it('suggests the web address from the name and saves the chosen features', async () => {
    api.upsertCompany.mockResolvedValue('new-id')
    const { onOpenChange } = renderPanel(null)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Company name'), 'Makati Tennis Club')
    expect(screen.getByLabelText(/Web address/)).toHaveValue('makati-tennis-club')

    const features = screen.getByRole('group', { name: 'Features' })
    await user.click(within(features).getByLabelText('Tennis'))
    await user.click(screen.getByRole('button', { name: 'Create company' }))

    expect(api.upsertCompany).toHaveBeenCalledWith({
      id: null,
      name: 'Makati Tennis Club',
      slug: 'makati-tennis-club',
      timezone: 'Asia/Manila',
      currency: 'PHP',
      maxUsers: null,
      maxCoaches: null,
      maxCourts: null,
      maxLessonTypes: null,
      features: ['tennis'],
      expectedVersion: null,
    })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('rejects a max users value that is not a whole number of 1 or more', async () => {
    renderPanel(null)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Company name'), 'Club C')
    await user.type(screen.getByLabelText(/Max users/), '0')
    await user.click(screen.getByRole('button', { name: 'Create company' }))
    expect(
      await screen.findByText(
        'Enter a whole number from 1 to 100,000, or leave it empty for no limit.',
      ),
    ).toBeInTheDocument()
    expect(api.upsertCompany).not.toHaveBeenCalled()
  })

  it('shows a taken web address next to the field', async () => {
    api.upsertCompany.mockRejectedValue({ code: '23505', message: 'duplicate key' })
    renderPanel(null)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Company name'), 'Club A')
    await user.click(screen.getByRole('button', { name: 'Create company' }))
    expect(
      await screen.findByText('Another company already uses this web address.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText(/Web address/)).toHaveFocus()
  })
})

describe('CompanyFormPanel — edit', () => {
  it('saves the coach, court and lesson type limits with the company', async () => {
    api.upsertCompany.mockResolvedValue('org-a')
    renderPanel(clubA)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/Max coaches/), '3')
    await user.type(screen.getByLabelText(/Max courts and areas/), '6')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.upsertCompany).toHaveBeenCalledWith(
      expect.objectContaining({ maxCoaches: 3, maxCourts: 6, maxLessonTypes: null }),
    )
  })

  it('keeps the web address fixed and warns when the limit drops below current users', async () => {
    renderPanel(clubA)
    const user = userEvent.setup()
    expect(screen.getByRole('textbox', { name: 'Web address' })).toHaveAttribute('readonly')
    const maxUsers = screen.getByLabelText(/Max users/)
    await user.clear(maxUsers)
    await user.type(maxUsers, '10')
    expect(screen.getByRole('status')).toHaveTextContent(
      'This company already has 12 users. Lowering the limit to 10 won’t remove anyone.',
    )
  })

  it('asks before suspending and then suspends', async () => {
    api.setCompanyStatus.mockResolvedValue()
    renderPanel(clubA)
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Suspend company' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Suspend Club A?' })
    expect(dialog).toHaveTextContent('Nothing is deleted')
    expect(api.setCompanyStatus).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Suspend company' }))
    expect(api.setCompanyStatus).toHaveBeenCalledWith('org-a', 'suspended')
  })

  it('asks before discarding unsaved changes', async () => {
    const { onOpenChange } = renderPanel(clubA)
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Company name'), ' Makati')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Discard changes?' })
    expect(onOpenChange).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole('button', { name: 'Discard changes' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
