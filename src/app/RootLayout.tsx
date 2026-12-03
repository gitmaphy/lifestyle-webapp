import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Toaster } from '@/components/ui/toaster'

/**
 * Moves focus to the new page's heading after client-side navigation, so keyboard and screen
 * reader users start at the top of the new page (WCAG 2.4.3). Skipped on the first load.
 */
function useFocusOnRouteChange() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const frame = window.requestAnimationFrame(() => {
      const main = document.getElementById('main')
      const target =
        main?.querySelector<HTMLElement>('[data-route-focus]') ?? main?.querySelector('h1') ?? main
      if (!target) return
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: false })
    })
    return () => {
      window.cancelAnimationFrame(frame)
    }
  }, [pathname])
}

/** Skip link, route focus and toasts for every page. Each layout provides its own <main id="main">. */
export function RootLayout() {
  useFocusOnRouteChange()
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-surface focus:px-4 focus:py-2 focus:shadow-pop"
      >
        Skip to main content
      </a>
      <Outlet />
      <Toaster />
    </>
  )
}
