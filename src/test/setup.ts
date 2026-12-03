import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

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
