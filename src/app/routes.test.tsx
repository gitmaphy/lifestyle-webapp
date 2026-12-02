import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from './routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
}

describe('routes', () => {
  it.each([
    ['/', 'Lifestyle Club'],
    ['/login', 'Sign in'],
    ['/admin', 'Super admin console'],
    ['/app/club-a', 'Club console'],
    ['/app/club-a/bookings', 'Club console'],
    ['/c/club-a', 'Your club'],
    ['/does-not-exist', 'Page not found'],
  ])('renders %s with heading "%s"', async (path, heading) => {
    renderAt(path)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('renders exactly one main landmark and a skip link', async () => {
    renderAt('/')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main',
    )
  })

  it('sets a descriptive document title', async () => {
    renderAt('/does-not-exist')
    await screen.findByRole('heading', { level: 1 })
    expect(document.title).toBe('Page not found · Lifestyle Club')
  })

  it('offers a way home from the 404 page', async () => {
    renderAt('/nope')
    expect(await screen.findByRole('link', { name: 'Go to the start page' })).toHaveAttribute(
      'href',
      '/',
    )
  })
})
