import { Outlet } from 'react-router'

/** Minimal frame for every route until the area shells land in session 004. */
export function RootLayout() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2"
      >
        Skip to main content
      </a>
      <main id="main" tabIndex={-1} className="mx-auto flex min-h-dvh max-w-3xl flex-col gap-4 p-6">
        <Outlet />
      </main>
    </>
  )
}
