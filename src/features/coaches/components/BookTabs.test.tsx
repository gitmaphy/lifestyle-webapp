import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import * as api from '../api'
import { BookTabs } from './BookTabs'

function renderTabs() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/c/club-a/book']}>
        <BookTabs orgId="org-1" slug="club-a" today="2026-12-11" />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('BookTabs', () => {
  it('hides Coaches when the club has no active coaches', async () => {
    vi.mocked(api.listCoaches).mockResolvedValueOnce([])
    renderTabs()
    expect(await screen.findByRole('link', { name: 'Book' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Coaches' })).not.toBeInTheDocument()
  })
  it('shows Coaches when the club has a coach', async () => {
    vi.mocked(api.listCoaches).mockResolvedValueOnce([
      {
        id: 'c1',
        userId: 'u1',
        name: 'Coach 1',
        bio: null,
        facilityTypes: ['tennis'],
        active: true,
        availability: [],
      },
    ])
    renderTabs()
    expect(await screen.findByRole('link', { name: 'Coaches' })).toHaveAttribute(
      'href',
      '/c/club-a/coaches',
    )
  })
})
