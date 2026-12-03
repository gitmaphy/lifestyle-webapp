import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { CommandPalette } from '@/app/shell/CommandPalette'
import { adminNav } from '@/app/shell/nav'
import { DataTable } from './data-table'
import { Panel, PanelFooter, PanelRow } from './settings'
import { EmptyState, ErrorState } from './states'
import { TrendPill } from './trend-pill'

describe('TrendPill', () => {
  it('reads as words, not just colour', () => {
    render(<TrendPill change={32.8} comparedTo="previous 30 days" />)
    expect(screen.getByText('Up 32.8% versus previous 30 days')).toBeInTheDocument()
  })

  it('treats a rise as bad when higher is worse', () => {
    const { container } = render(
      <TrendPill change={6.4} higherIsBetter={false} comparedTo="previous 30 days" />,
    )
    expect(container.firstElementChild).toHaveClass('text-danger')
  })
})

type Row = { id: string; name: string; visits: number }
const rows: Row[] = [
  { id: '1', name: 'Member 2', visits: 31 },
  { id: '2', name: 'Member 1', visits: 12 },
  { id: '3', name: 'Member 3', visits: 2 },
]

function renderTable() {
  render(
    <DataTable
      caption="Members"
      filterLabel="Filter members"
      rows={rows}
      rowKey={(r) => r.id}
      emptyTitle="No members match"
      emptyDescription="Try another name."
      columns={[
        { id: 'name', header: 'Name', cell: (r) => r.name, sortValue: (r) => r.name },
        { id: 'visits', header: 'Visits', cell: (r) => r.visits, sortValue: (r) => r.visits },
      ]}
    />,
  )
}

const bodyNames = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent)

describe('DataTable', () => {
  it('sorts by a column and announces it with aria-sort', async () => {
    renderTable()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Visits' }))
    expect(screen.getByRole('columnheader', { name: 'Visits' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    expect(bodyNames()).toEqual(['Member 3', 'Member 1', 'Member 2'])
    await user.click(screen.getByRole('button', { name: 'Visits' }))
    expect(bodyNames()).toEqual(['Member 2', 'Member 1', 'Member 3'])
  })

  it('filters rows and shows the empty state when nothing matches', async () => {
    renderTable()
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Filter members'), 'member 1')
    expect(bodyNames()).toEqual(['Member 1'])
    await user.clear(screen.getByLabelText('Filter members'))
    await user.type(screen.getByLabelText('Filter members'), 'nobody')
    expect(screen.getByText('No members match')).toBeInTheDocument()
  })
})

describe('states', () => {
  it('EmptyState shows its call to action', () => {
    render(
      <EmptyState
        title="No bookings yet"
        description="Add a court."
        action={<button>Add</button>}
      />,
    )
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
  })

  it('ErrorState is announced and retries', async () => {
    const onRetry = vi.fn()
    render(<ErrorState message="Couldn’t load." onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})

function DirtyPanel() {
  const [value, setValue] = useState('Club A')
  return (
    <Panel
      as="form"
      onSubmit={(e) => {
        e.preventDefault()
      }}
    >
      <PanelRow label="Club name" help="Shown to members." controlId="name">
        <input
          id="name"
          aria-describedby="name-help"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
          }}
        />
      </PanelRow>
      <PanelFooter
        dirty={value !== 'Club A'}
        saving={false}
        onCancel={() => {
          setValue('Club A')
        }}
      />
    </Panel>
  )
}

describe('settings panel', () => {
  it('links help text, enables Save only when changed, and Cancel restores', async () => {
    render(<DirtyPanel />)
    const user = userEvent.setup()
    const input = screen.getByLabelText('Club name')
    expect(input).toHaveAccessibleDescription('Shown to members.')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    await user.type(input, '!')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(input).toHaveValue('Club A')
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull()
  })
})

function PaletteHarness() {
  const [open, setOpen] = useState(false)
  return (
    <MemoryRouter>
      <button
        type="button"
        onClick={() => {
          setOpen(true)
        }}
      >
        Search
      </button>
      <CommandPalette items={adminNav()} open={open} onOpenChange={setOpen} />
    </MemoryRouter>
  )
}

describe('CommandPalette', () => {
  it('opens with Ctrl+K, lists pages, closes with Escape and returns focus', async () => {
    render(<PaletteHarness />)
    const user = userEvent.setup()
    const trigger = screen.getByRole('button', { name: 'Search' })
    await user.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Search and go to' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Companies' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(trigger).toHaveFocus()

    await user.keyboard('{Control>}k{/Control}')
    expect(await screen.findByRole('dialog', { name: 'Search and go to' })).toBeInTheDocument()
  })
})
