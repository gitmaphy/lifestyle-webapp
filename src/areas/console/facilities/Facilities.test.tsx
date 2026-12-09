import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/features/auth/api'
import type { MyOrg } from '@/features/auth/routing'
import * as facilitiesApi from '@/features/facilities/api'
import type { Facility, Resource } from '@/features/facilities/api'
import * as typesApi from '@/features/facility-types/api'
import * as settingsApi from '@/features/org-settings/api'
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

vi.mock('@/features/facilities/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/facilities/api')>()
  return {
    ...actual,
    listFacilities: vi.fn(),
    getFacility: vi.fn(),
    createFacility: vi.fn(),
    updateFacility: vi.fn(),
    listResources: vi.fn(),
    createResource: vi.fn(),
    updateResource: vi.fn(),
    listUpcomingBlocks: vi.fn(),
    addBlock: vi.fn(),
    removeBlock: vi.fn(),
  }
})

vi.mock('@/features/org-settings/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/org-settings/api')>()
  return { ...actual, getOrgSettings: vi.fn() }
})

vi.mock('@/features/facility-types/api', () => ({ listFacilityTypes: vi.fn() }))

const auth = vi.mocked(authApi)
const api = vi.mocked(facilitiesApi)

const hall: Facility = {
  id: 'fac-1',
  orgId: 'org-a',
  facilityType: 'pickleball',
  name: 'Main hall',
  location: null,
  active: true,
}
const court1: Resource = {
  id: 'court-1',
  facilityId: 'fac-1',
  name: 'Court 1',
  attributes: { surface: 'Sport tiles', indoor: true },
  sortOrder: 1,
  active: true,
}

function signedInAs(role: MyOrg['role'], enabledFeatures = ['pickleball']) {
  auth.fetchMyOrgs.mockResolvedValue([
    {
      orgId: 'org-a',
      slug: 'club-a',
      name: 'Club A',
      status: 'active',
      timezone: 'Asia/Manila',
      currency: 'PHP',
      role,
      enabledFeatures,
    },
  ])
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getSession.mockResolvedValue(fakeSession())
  auth.isPlatformAdmin.mockResolvedValue(false)
  auth.getAssuranceLevel.mockResolvedValue({ current: 'aal1', next: 'aal1' })
  vi.mocked(settingsApi).getOrgSettings.mockRejectedValue(new Error('not needed'))
  vi.mocked(typesApi).listFacilityTypes.mockResolvedValue([
    {
      key: 'pickleball',
      name: 'Pickleball',
      config: {
        resource: { singular: 'Court', plural: 'Courts' },
        attributes: [
          {
            key: 'surface',
            label: 'Surface',
            type: 'select',
            options: ['Concrete', 'Sport tiles'],
          },
          { key: 'indoor', label: 'Indoor', type: 'boolean' },
        ],
      },
    },
  ])
  api.listFacilities.mockResolvedValue([])
  api.getFacility.mockResolvedValue(hall)
  api.listResources.mockResolvedValue([court1])
  api.listUpcomingBlocks.mockResolvedValue([])
  signedInAs('owner')
})

describe('Facilities list', () => {
  it('lets the owner add the first facility and opens it', async () => {
    api.createFacility.mockResolvedValue('fac-1')
    const user = userEvent.setup()
    renderApp('/app/club-a/facilities/pickleball')
    expect(await screen.findByText('No facilities yet')).toBeInTheDocument()
    const [addButton] = screen.getAllByRole('button', { name: 'Add facility' })
    if (!addButton) throw new Error('no add button')
    await user.click(addButton)
    const panel = await screen.findByRole('dialog', { name: 'Add a pickleball facility' })
    await user.click(within(panel).getByRole('button', { name: 'Add facility' }))
    expect(await within(panel).findByText('Enter a name.')).toBeInTheDocument()
    await user.type(within(panel).getByLabelText('Name'), 'Main hall')
    await user.click(within(panel).getByRole('button', { name: 'Add facility' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Main hall' })).toBeInTheDocument()
    expect(api.createFacility).toHaveBeenCalledWith('org-a', 'pickleball', {
      name: 'Main hall',
      location: '',
    })
  })

  it('hides a feature the club doesn’t have', async () => {
    signedInAs('owner', ['tennis'])
    renderApp('/app/club-a/facilities/pickleball')
    expect(
      await screen.findByText('This feature isn’t turned on for your club'),
    ).toBeInTheDocument()
    expect(api.listFacilities).not.toHaveBeenCalled()
  })

  it('is read-only for front desk staff', async () => {
    signedInAs('staff')
    api.listFacilities.mockResolvedValue([hall])
    renderApp('/app/club-a/facilities/pickleball')
    expect(await screen.findByRole('link', { name: 'Main hall' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add facility' })).not.toBeInTheDocument()
  })
})

describe('Facility detail', () => {
  it('lists courts with their details and adds a court from the type’s fields', async () => {
    api.createResource.mockResolvedValue()
    const user = userEvent.setup()
    renderApp('/app/club-a/facilities/pickleball/fac-1')
    expect(await screen.findByText('Sport tiles · Indoor')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add court' }))
    const panel = await screen.findByRole('dialog', { name: 'Add a court' })
    await user.type(within(panel).getByLabelText('Name'), 'Court 2')
    await user.selectOptions(within(panel).getByLabelText('Surface'), 'Concrete')
    await user.selectOptions(within(panel).getByLabelText('Indoor'), 'false')
    await user.click(within(panel).getByRole('button', { name: 'Add court' }))
    await vi.waitFor(() => {
      expect(api.createResource).toHaveBeenCalledWith(
        { ...hall },
        { name: 'Court 2', attributes: { surface: 'Concrete', indoor: false } },
        2,
      )
    })
  })

  it('shows the empty state when there are no courts', async () => {
    api.listResources.mockResolvedValue([])
    renderApp('/app/club-a/facilities/pickleball/fac-1')
    expect(await screen.findByText('Add your first court')).toBeInTheDocument()
  })

  it('blocks a court in the club’s time zone and checks the end is after the start', async () => {
    api.addBlock.mockResolvedValue()
    const user = userEvent.setup()
    renderApp('/app/club-a/facilities/pickleball/fac-1')
    await user.click(await screen.findByRole('button', { name: 'Block time on Court 1' }))
    const panel = await screen.findByRole('dialog', { name: 'Block time' })
    const set = async (label: string, value: string) => {
      const input = within(panel).getByLabelText(label)
      await user.clear(input)
      await user.type(input, value)
    }
    await set('Start date', '2099-01-10')
    await set('End date', '2099-01-10')
    await set('Start time', '12:00')
    await set('End time', '08:00')
    await user.type(within(panel).getByLabelText('Reason'), 'Resurfacing')
    await user.click(within(panel).getByRole('button', { name: 'Add block' }))
    expect(await within(panel).findByText('The end must be after the start.')).toBeInTheDocument()
    await set('End time', '16:00')
    await user.click(within(panel).getByRole('button', { name: 'Add block' }))
    await vi.waitFor(() => {
      expect(api.addBlock).toHaveBeenCalledWith(
        { id: 'court-1', orgId: 'org-a' },
        new Date('2099-01-10T04:00:00Z'),
        new Date('2099-01-10T08:00:00Z'),
        'Resurfacing',
      )
    })
  })

  it('shows overlapping blocks as a clear error', async () => {
    api.addBlock.mockRejectedValue({ code: '23P01' })
    const user = userEvent.setup()
    renderApp('/app/club-a/facilities/pickleball/fac-1')
    await user.click(await screen.findByRole('button', { name: 'Block time on Court 1' }))
    const panel = await screen.findByRole('dialog', { name: 'Block time' })
    const date = within(panel).getByLabelText('Start date')
    await user.clear(date)
    await user.type(date, '2099-01-10')
    const end = within(panel).getByLabelText('End date')
    await user.clear(end)
    await user.type(end, '2099-01-10')
    await user.type(within(panel).getByLabelText('Reason'), 'Event')
    await user.click(within(panel).getByRole('button', { name: 'Add block' }))
    expect(await within(panel).findByRole('alert')).toHaveTextContent(/overlaps another block/)
  })

  it('asks before archiving a facility', async () => {
    api.updateFacility.mockResolvedValue()
    const user = userEvent.setup()
    renderApp('/app/club-a/facilities/pickleball/fac-1')
    await user.click(await screen.findByRole('button', { name: 'Archive' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Archive Main hall?' })
    await user.click(within(dialog).getByRole('button', { name: 'Archive facility' }))
    await vi.waitFor(() => {
      expect(api.updateFacility).toHaveBeenCalledWith('fac-1', { active: false })
    })
  })
})
