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

// Payment state and history (staff panels, My bookings, Membership); tests override per file.
// Feed: no posts by default, so the Book tabs hide Feed.
vi.mock('@/features/feed/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/feed/api')>()
  return { ...actual, getFeed: vi.fn(() => Promise.resolve([])) }
})

// Sessions: nothing scheduled by default, so the Book tabs hide Open plays.
vi.mock('@/features/sessions/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/sessions/api')>()
  return { ...actual, getSessions: vi.fn(() => Promise.resolve([])) }
})

// Coaches: no coaches by default, so the Book tabs show only Book.
vi.mock('@/features/coaches/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/coaches/api')>()
  return { ...actual, listCoaches: vi.fn(() => Promise.resolve([])) }
})

vi.mock('@/features/payments/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/payments/api')>()
  return {
    ...actual,
    getPaymentStates: vi.fn(() => Promise.resolve(new Map())),
    getPaymentHistory: vi.fn(() => Promise.resolve([])),
    recordPayment: vi.fn(),
    recordRefund: vi.fn(),
  }
})

// Platform subscription (console banner for owners/admins): none by default; tests override.
vi.mock('@/features/subscriptions/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/subscriptions/api')>()
  return {
    ...actual,
    getMySubscription: vi.fn(() => Promise.resolve(null)),
    listPlans: vi.fn(() => Promise.resolve([])),
    getBillingOverview: vi.fn(() => Promise.resolve([])),
    getBillingSettings: vi.fn(() => Promise.resolve({ autoSuspend: false, graceDays: 7 })),
    listPayments: vi.fn(() => Promise.resolve([])),
    upsertPlan: vi.fn(),
    setCompanyPlan: vi.fn(),
    recordPayment: vi.fn(),
    saveBillingSettings: vi.fn(),
  }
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
