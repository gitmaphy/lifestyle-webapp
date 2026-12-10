import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Every shell shows the notifications bell; tests that need notifications override these.
vi.mock('@/features/notifications/api', () => ({
  getMyNotifications: vi.fn(() => Promise.resolve([])),
  markNotificationsRead: vi.fn(() => Promise.resolve()),
  subscribeNotifications: vi.fn(() => () => undefined),
}))

// The member's own membership (Review page, Membership page); tests override per file.
vi.mock('@/features/memberships/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/memberships/api')>()
  return { ...actual, getMyEntitlements: vi.fn(() => Promise.resolve(null)) }
})

// jsdom lacks these browser APIs, which cmdk and Radix use for layout.
class ResizeObserverStub {
  observe() {
    // no layout in jsdom
  }
  unobserve() {
    // no layout in jsdom
  }
  disconnect() {
    // no layout in jsdom
  }
}
if (!('ResizeObserver' in globalThis)) {
  Object.defineProperty(globalThis, 'ResizeObserver', { value: ResizeObserverStub })
}
if (!('scrollIntoView' in Element.prototype)) {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    value: () => {
      // no scrolling in jsdom
    },
  })
}

afterEach(() => {
  cleanup()
})
